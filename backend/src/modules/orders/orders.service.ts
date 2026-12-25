import { quoteBluk, reserveOrderBluk, settleOrderBluk } from '../rewards/bluk-checkout';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import { createHash } from "crypto";
import { Pool, PoolClient } from "pg";
import { DB_POOL } from "../../database/database.module";
import { AddressesService } from "../addresses/addresses.service";
import type { SessionUser } from "../auth/auth.types";
import { InventoryService } from "../inventory/inventory.service";
import { RecommendationsService } from "../recommendations/recommendations.service";
import { VipService } from "../vip/vip.service";
import { PaymentsService } from "../payments/payments.service";
import { RefundsService } from "../refunds/refunds.service";
import { CreateOrderDto } from "./dto/create-order.dto";
import { QuoteOrderDto } from "./dto/quote-order.dto";
import {
  calculatePricing,
  moneyToVnd,
  percentageToHundredths,
  PricingInputLine,
  PromotionRule,
} from "./pricing";

type OrderStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "completed"
  | "cancelled";
type BookRow = {
  id: number;
  title: string;
  price: string;
  stock: number;
  category_id: number;
  category_name: string;
};
type LoadedPromotion = PromotionRule & {
  discountValueRaw: string;
  maximumDiscountRaw: string | null;
  minimumOrderAmountRaw: string;
};

@Injectable()
export class OrdersService {
  constructor(
    @Inject(DB_POOL) private readonly db: Pool,
    private readonly addresses: AddressesService,
    private readonly inventory: InventoryService,
    private readonly recommendations: RecommendationsService,
    private readonly vip: VipService,
    private readonly payments: PaymentsService,
    private readonly refunds: RefundsService,
  ) {}

  async quote(user: SessionUser, dto: QuoteOrderDto) {
    const quantities = this.normalizeItems(dto.items),
      ids = [...quantities.keys()].sort((a, b) => a - b);
    const books = await this.loadBooks(this.db, ids, false);
    for (const book of books) {
      const quantity = quantities.get(book.id)!;
      if (quantity > book.stock)
        throw new BadRequestException(
          `Sách “${book.title}” chỉ còn ${book.stock} cuốn`,
        );
    }
    const pricing = await this.price(
      this.db,
      books,
      quantities,
      dto.voucherCode,
      user.id,
    );
    const bluk = await quoteBluk(this.db, user.id, pricing.result.finalTotal, dto.useBluk);
    return { ...this.toQuote(pricing.result, pricing.promotion, books, pricing.vipRule), ...bluk, finalTotal: bluk.cashPayable };
  }

  async voucherCandidates(user:SessionUser,dto:QuoteOrderDto){
    const quantities=this.normalizeItems(dto.items),books=await this.loadBooks(this.db,[...quantities.keys()].sort((a,b)=>a-b),false);
    for(const book of books)if(quantities.get(book.id)!>book.stock)throw new BadRequestException(`Sách “${book.title}” chỉ còn ${book.stock} cuốn`);
    const base=await this.price(this.db,books,quantities,undefined,user.id);
    const saved=await this.db.query(`SELECT p.id AS "promotionId",p.code,p.name,p.description,p.discount_type AS "discountType",p.discount_value::float8 AS "discountValue",p.maximum_discount::float8 AS "maximumDiscount",p.minimum_order_amount::float8 AS "minimumOrderAmount",p.scope,p.start_at AS "startAt",p.end_at AS "endAt",p.is_active AS "isActive",p.usage_limit_per_user AS "perUserLimit",p.usage_limit_total AS "totalLimit",vt.name AS "requiredTierName",(SELECT COUNT(*)::int FROM promotion_usages pu WHERE pu.promotion_id=p.id AND pu.user_id=$1) AS "usedByUser",(SELECT COUNT(*)::int FROM promotion_usages pu WHERE pu.promotion_id=p.id) AS "usedTotal" FROM user_vouchers uv JOIN promotions p ON p.id=uv.promotion_id LEFT JOIN vip_tiers vt ON vt.id=p.minimum_vip_tier_id WHERE uv.user_id=$1 ORDER BY p.id`,[user.id]);
    const candidates=[];
    for(const row of saved.rows){
      const remainingByUser=row.perUserLimit===null?null:Math.max(0,row.perUserLimit-row.usedByUser);
      let eligible=true,reasonCode:string|null=null,reasonMessage:string|null=null,estimatedSavings=0;
      try{const candidate=await this.price(this.db,books,quantities,row.code,user.id);estimatedSavings=base.result.finalTotal-candidate.result.finalTotal}
      catch(error){if(!(error instanceof BadRequestException))throw error;eligible=false;const response=error.getResponse();reasonCode=typeof response==='object'?(response as {code?:string}).code||'PROMOTION_INVALID':'PROMOTION_INVALID';
       const shortfall=Math.max(0,row.minimumOrderAmount-base.result.grossSubtotal);
       const messages:Record<string,string>={PROMOTION_SCOPE_MISMATCH:'Voucher này không khả dụng đối với một số sản phẩm trong đơn hàng.',PROMOTION_MINIMUM_NOT_MET:`Đơn hàng cần thêm ${new Intl.NumberFormat('vi-VN',{style:'currency',currency:'VND'}).format(shortfall)} để đủ điều kiện sử dụng voucher này.`,PROMOTION_VIP_TIER_REQUIRED:typeof response==='object'&&typeof (response as {message?:unknown}).message==='string'?(response as {message:string}).message:`Voucher yêu cầu hạng ${row.requiredTierName} trở lên.`,PROMOTION_USER_LIMIT_REACHED:`Bạn đã sử dụng hết ${row.usedByUser}/${row.perUserLimit} lượt của voucher này.`,PROMOTION_USAGE_LIMIT_REACHED:'Voucher đã hết lượt sử dụng.',PROMOTION_EXPIRED:'Voucher đã hết hạn.',PROMOTION_NOT_STARTED:'Voucher chưa đến thời gian sử dụng.',PROMOTION_INACTIVE:'Voucher hiện không hoạt động.'};
       reasonMessage=messages[reasonCode]||'Voucher không khả dụng cho đơn hàng này.';
      }
      const status=!row.isActive?'disabled':Date.now()>=new Date(row.endAt).getTime()?'expired':row.totalLimit!==null&&row.usedTotal>=row.totalLimit?'exhausted':remainingByUser===0?'user_exhausted':Date.now()<new Date(row.startAt).getTime()?'scheduled':'active';
      candidates.push({...row,status,eligible,reasonCode,reasonMessage,estimatedSavings,remainingByUser});
    }
    return candidates.sort((a,b)=>Number(b.eligible)-Number(a.eligible)||b.estimatedSavings-a.estimatedSavings||new Date(a.endAt).getTime()-new Date(b.endAt).getTime()||a.promotionId-b.promotionId);
  }

  async create(user: SessionUser, dto: CreateOrderDto) {
    const client = await this.db.connect(),
      requestHash = this.checkoutHash(dto);
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(84202,$1)", [user.id]);
      const previous = await client.query(
        "SELECT id,idempotency_hash FROM orders WHERE user_id=$1 AND idempotency_key=$2",
        [user.id, dto.idempotencyKey],
      );
      if (previous.rows[0]) {
        if (previous.rows[0].idempotency_hash !== requestHash)
          throw new ConflictException(
            "Checkout key đã được sử dụng cho nội dung khác",
          );
        await client.query("COMMIT");
        return this.detail(Number(previous.rows[0].id), user);
      }
      const shipping = dto.addressId
        ? await this.addresses.findForCheckout(user.id, dto.addressId, client)
        : {
            recipientName: (dto.recipientName || dto.customerName || "").trim(),
            phone: (dto.phone || "").trim(),
            addressLine: (dto.addressLine || dto.address || "").trim(),
            ward: dto.ward?.trim() || "",
            district: dto.district?.trim() || "",
            province: dto.province?.trim() || "",
            note: dto.shippingNote?.trim() || "",
          };
      if (!shipping.recipientName || !shipping.phone || !shipping.addressLine)
        throw new BadRequestException({
          code: "SHIPPING_ADDRESS_REQUIRED",
          message: "Vui lòng chọn hoặc thêm địa chỉ giao hàng.",
        });
      const quantities = this.normalizeItems(dto.items),
        ids = [...quantities.keys()].sort((a, b) => a - b),
        books = await this.loadBooks(client, ids, true);
      for (const book of books) {
        const quantity = quantities.get(book.id)!;
        if (quantity > book.stock)
          throw new BadRequestException(
            `Sách “${book.title}” chỉ còn ${book.stock} cuốn`,
          );
      }
      if (this.normalizeCode(dto.voucherCode))
        await client.query(
          "SELECT id FROM promotions WHERE code=$1 FOR UPDATE",
          [this.normalizeCode(dto.voucherCode)],
        );
      const pricing = await this.price(
          client,
          books,
          quantities,
          dto.voucherCode,
          user.id,
        ),
        fullAddress = [
          shipping.addressLine,
          shipping.ward,
          shipping.district,
          shipping.province,
        ]
          .filter(Boolean)
          .join(", ");
      const bluk = await quoteBluk(client, user.id, pricing.result.finalTotal, dto.useBluk, Boolean(dto.useBluk));
      const paymentDeadline =
        dto.paymentMethod === "payos"
          ? new Date(Date.now() + this.payments.reservationMinutes() * 60000)
          : null;
      const order = await client.query(
        `INSERT INTO orders(user_id,customer_name,phone,address,note,total,gross_subtotal,promotion_discount_amount,vip_discount_amount,total_discount,vip_tier_code_snapshot,vip_tier_name_snapshot,vip_tier_level_snapshot,vip_discount_percent_snapshot,shipping_recipient_name,shipping_phone,shipping_address_line,shipping_ward,shipping_district,shipping_province,shipping_note,idempotency_key,idempotency_hash,payment_method,payment_deadline_at,inventory_reserved) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21,$22,$23,$24,$25,TRUE) RETURNING id`,
        [
          user.id,
          shipping.recipientName,
          shipping.phone,
          fullAddress,
          dto.note || "",
          pricing.result.finalTotal,
          pricing.result.grossSubtotal,
          pricing.result.promotionDiscount,
          pricing.result.vipDiscount,
          pricing.result.totalDiscount,
          pricing.vipRule.tierCode,
          pricing.vipRule.tierName,
          pricing.vipRule.tierLevel,
          pricing.vipRule.discountPercentHundredths / 100,
          shipping.recipientName,
          shipping.phone,
          shipping.addressLine,
          shipping.ward,
          shipping.district,
          shipping.province,
          shipping.note,
          dto.idempotencyKey,
          requestHash,
          dto.paymentMethod,
          paymentDeadline,
        ],
      );
      for (const line of pricing.result.lines) {
        const book = books.find((item) => item.id === line.bookId)!;
        await client.query(
          `INSERT INTO order_items(order_id,book_id,title,price,quantity,category_name,category_id_snapshot,gross_line_total,promotion_discount_amount,vip_discount_amount,discount_amount,net_line_total) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [
            order.rows[0].id,
            book.id,
            book.title,
            line.unitPrice,
            line.quantity,
            book.category_name,
            book.category_id,
            line.grossLineTotal,
            line.promotionDiscountAmount,
            line.vipDiscountAmount,
            line.discountAmount,
            line.netLineTotal,
          ],
        );
      }
      if (pricing.promotion)
        await client.query(
          `INSERT INTO order_promotions(order_id,promotion_id,code_snapshot,name_snapshot,discount_type_snapshot,discount_value_snapshot,maximum_discount_snapshot,minimum_order_amount_snapshot,scope_snapshot,eligible_amount,discount_amount) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [
            order.rows[0].id,
            pricing.promotion.id,
            pricing.promotion.code,
            pricing.promotion.name,
            pricing.promotion.discountType,
            pricing.promotion.discountValueRaw,
            pricing.promotion.maximumDiscountRaw,
            pricing.promotion.minimumOrderAmountRaw,
            pricing.promotion.scope,
            pricing.result.eligibleAmount,
            pricing.result.promotionDiscount,
          ],
        );
      if (pricing.promotion)
        await client.query(
          "INSERT INTO promotion_usages(promotion_id,user_id,order_id) VALUES($1,$2,$3)",
          [pricing.promotion.id, user.id, order.rows[0].id],
        );
      await this.inventory.reserveForOrder(
        client,
        pricing.result.lines.map((line) => ({
          book_id: line.bookId,
          quantity: line.quantity,
        })),
        order.rows[0].id,
        user.id,
      );
      await reserveOrderBluk(client, Number(order.rows[0].id), user.id, bluk.blukUsed);
      if (dto.paymentMethod === "cod" || bluk.cashPayable === 0)
        await settleOrderBluk(client, Number(order.rows[0].id), "spend");
      await this.payments.createInitial(client, {
        id: Number(order.rows[0].id),
        userId: user.id,
        total: bluk.cashPayable,
        method: dto.paymentMethod,
      });
      await this.appendHistory(
        client,
        order.rows[0].id,
        null,
        "pending",
        "Đơn hàng được tạo",
        user.id,
      );
      await client.query("COMMIT");
      if (dto.paymentMethod === "payos" && bluk.cashPayable > 0) {
        const payment = await this.payments.startPayOS(
          user,
          Number(order.rows[0].id),
        );
        return { ...(await this.detail(order.rows[0].id, user)), payment };
      }
      return this.detail(order.rows[0].id, user);
    } catch (error) {
      await client.query("ROLLBACK");
      if ((error as { code?: string }).code === "23505") {
        const previous = await this.db.query(
          "SELECT id,idempotency_hash FROM orders WHERE user_id=$1 AND idempotency_key=$2",
          [user.id, dto.idempotencyKey],
        );
        if (previous.rows[0]?.idempotency_hash === requestHash)
          return this.detail(Number(previous.rows[0].id), user);
        if (previous.rows[0])
          throw new ConflictException(
            "Checkout key đã được sử dụng cho nội dung khác",
          );
      }
      throw error;
    } finally {
      client.release();
    }
  }

  private checkoutHash(dto: CreateOrderDto) {
    const items = [...this.normalizeItems(dto.items)]
      .sort(([a], [b]) => a - b)
      .map(([bookId, quantity]) => ({ bookId, quantity }));
    const normalized = {
      addressId: dto.addressId || null,
      recipientName:
        dto.recipientName?.trim() || dto.customerName?.trim() || "",
      phone: dto.phone?.trim() || "",
      addressLine: dto.addressLine?.trim() || dto.address?.trim() || "",
      ward: dto.ward?.trim() || "",
      district: dto.district?.trim() || "",
      province: dto.province?.trim() || "",
      shippingNote: dto.shippingNote?.trim() || "",
      note: dto.note?.trim() || "",
      voucherCode: this.normalizeCode(dto.voucherCode) || null,
      paymentMethod: dto.paymentMethod,
      ...(dto.useBluk ? { useBluk: true } : {}),
      items,
    };
    return createHash("sha256")
      .update(JSON.stringify(normalized))
      .digest("hex");
  }
  private normalizeCode(code?: string) {
    return code?.trim().toUpperCase() || "";
  }
  private normalizeItems(items: { bookId: number; quantity: number }[]) {
    const quantities = new Map<number, number>();
    for (const line of items)
      quantities.set(
        Number(line.bookId),
        (quantities.get(Number(line.bookId)) || 0) + Number(line.quantity),
      );
    return quantities;
  }
  private async loadBooks(db: Pool | PoolClient, ids: number[], lock: boolean) {
    const result = await db.query(
      `SELECT b.id,b.title,b.price::text price,b.stock,c.id category_id,c.name category_name FROM books b JOIN categories c ON c.id=b.category_id WHERE b.id=ANY($1::int[]) AND b.is_active=TRUE AND c.is_active=TRUE AND b.release_status<>'cancelled' AND (b.release_status<>'scheduled' OR b.release_at<=NOW()) ORDER BY b.id${lock ? " FOR NO KEY UPDATE OF b FOR SHARE OF c" : ""}`,
      [ids],
    );
    if (result.rowCount !== ids.length)
      throw new BadRequestException("Một hoặc nhiều sách đã ngừng bán");
    return result.rows as BookRow[];
  }
  private async price(
    db: Pool | PoolClient,
    books: BookRow[],
    quantities: Map<number, number>,
    voucherCode: string | undefined,
    userId: number,
  ) {
    const code = this.normalizeCode(voucherCode);

    const [promotion, vipRule] = await Promise.all([
      code ? this.loadPromotion(db, code, userId) : undefined,
      this.vip.pricingRule(db, userId),
    ]);
    if(code)await this.vip.assertPromotionEligibility(db,userId,code);
    const lines: PricingInputLine[] = books.map((book) => ({
      bookId: book.id,
      categoryId: book.category_id,
      unitPrice: moneyToVnd(book.price),
      quantity: quantities.get(book.id)!,
    }));
    try {
      return {
        result: calculatePricing(lines, promotion, vipRule),
        promotion,
        vipRule,
      };
    } catch (error) {
      if ((error as Error).message === 'PROMOTION_SCOPE_MISMATCH') throw new BadRequestException({code:'PROMOTION_SCOPE_MISMATCH',message:'Voucher này không khả dụng đối với một số sản phẩm trong đơn hàng.'});
      if ((error as Error).message === "PROMOTION_MINIMUM_NOT_MET")
        throw new BadRequestException({
          code: "PROMOTION_MINIMUM_NOT_MET",
          message: "Đơn hàng chưa đạt giá trị tối thiểu.",
        });
      if ((error as Error).message === "PROMOTION_NOT_ELIGIBLE")
        throw new BadRequestException({
          code: "PROMOTION_NOT_ELIGIBLE",
          message: "Mã này không áp dụng cho các sản phẩm trong đơn hàng.",
        });
      throw error;
    }
  }
  private async loadPromotion(
    db: Pool | PoolClient,
    code: string,
    userId: number,
  ): Promise<LoadedPromotion> {
    const result = await db.query(
      `SELECT p.id,p.code,p.name,p.discount_type,p.discount_value::text,p.maximum_discount::text,p.minimum_order_amount::text,p.usage_limit_total,p.usage_limit_per_user,p.scope,p.is_active,p.start_at,p.end_at,(SELECT COUNT(*)::int FROM promotion_usages pu WHERE pu.promotion_id=p.id) total_usage,(SELECT COUNT(*)::int FROM promotion_usages pu WHERE pu.promotion_id=p.id AND pu.user_id=$2) user_usage,COALESCE(array_agg(DISTINCT pb.book_id) FILTER(WHERE pb.book_id IS NOT NULL),'{}') book_ids,COALESCE(array_agg(DISTINCT pc.category_id) FILTER(WHERE pc.category_id IS NOT NULL),'{}') category_ids FROM promotions p LEFT JOIN promotion_books pb ON pb.promotion_id=p.id LEFT JOIN promotion_categories pc ON pc.promotion_id=p.id WHERE p.code=$1 GROUP BY p.id`,
      [code, userId],
    );
    const row = result.rows[0];
    if (!row)
      throw new BadRequestException({
        code: "PROMOTION_INVALID",
        message: "Mã khuyến mãi không tồn tại.",
      });
    if (!row.is_active)
      throw new BadRequestException({
        code: "PROMOTION_INACTIVE",
        message: "Mã khuyến mãi hiện đang tắt.",
      });
    const now = Date.now();
    if (now < new Date(row.start_at).getTime())
      throw new BadRequestException({
        code: "PROMOTION_NOT_STARTED",
        message: "Mã khuyến mãi chưa bắt đầu.",
      });
    if (now >= new Date(row.end_at).getTime())
      throw new BadRequestException({
        code: "PROMOTION_EXPIRED",
        message: "Mã khuyến mãi đã hết hạn.",
      });
    if (
      row.usage_limit_total !== null &&
      row.total_usage >= row.usage_limit_total
    )
      throw new BadRequestException({
        code: "PROMOTION_USAGE_LIMIT_REACHED",
        message: "Mã khuyến mãi đã hết lượt sử dụng.",
      });
    if (
      row.usage_limit_per_user !== null &&
      row.user_usage >= row.usage_limit_per_user
    )
      throw new BadRequestException({
        code: "PROMOTION_USER_LIMIT_REACHED",
        message: "Bạn đã sử dụng hết số lượt cho mã này.",
      });
    return {
      id: row.id,
      code: row.code,
      name: row.name,
      discountType: row.discount_type,
      discountValueHundredths:
        row.discount_type === "percentage"
          ? percentageToHundredths(row.discount_value)
          : moneyToVnd(row.discount_value),
      discountValueRaw: row.discount_value,
      maximumDiscount:
        row.maximum_discount === null ? null : moneyToVnd(row.maximum_discount),
      maximumDiscountRaw: row.maximum_discount,
      minimumOrderAmount: moneyToVnd(row.minimum_order_amount),
      minimumOrderAmountRaw: row.minimum_order_amount,
      scope: row.scope,
      bookIds: row.book_ids.map(Number),
      categoryIds: row.category_ids.map(Number),
    };
  }
  private toQuote(
    result: ReturnType<typeof calculatePricing>,
    promotion: LoadedPromotion | undefined,
    books: BookRow[],
    vip?: {
      tierCode: string;
      tierName: string;
      tierLevel: number;
      discountPercentHundredths: number;
    },
  ) {
    return {
      grossSubtotal: result.grossSubtotal,
      promotionDiscount: result.promotionDiscount,
      vipDiscount: result.vipDiscount,
      totalDiscount: result.totalDiscount,
      finalTotal: result.finalTotal,
      promotion: promotion
        ? {
            code: promotion.code,
            name: promotion.name,
            discountType: promotion.discountType,
            discountValue: Number(promotion.discountValueRaw),
            maximumDiscount: promotion.maximumDiscount,
            eligibleAmount: result.eligibleAmount,
            discountAmount: result.promotionDiscount,
          }
        : null,
      vip: vip
        ? {
            tierCode: vip.tierCode,
            tierName: vip.tierName,
            tierLevel: vip.tierLevel,
            discountPercent: vip.discountPercentHundredths / 100,
            discountAmount: result.vipDiscount,
          }
        : null,
      items: result.lines.map((line) => ({
        bookId: line.bookId,
        title: books.find((book) => book.id === line.bookId)?.title,
        unitPrice: line.unitPrice,
        quantity: line.quantity,
        grossLineTotal: line.grossLineTotal,
        promotionDiscountAmount: line.promotionDiscountAmount,
        vipDiscountAmount: line.vipDiscountAmount,
        discountAmount: line.discountAmount,
        netLineTotal: line.netLineTotal,
      })),
    };
  }

  async listForUser(user: SessionUser) {
    const [orders, shipments] = await Promise.all([
      this.queryOrders("WHERE o.user_id=$1", [user.id]),
      this.db.query(`
        SELECT s.order_id,s.status FROM shipments s
        JOIN orders o ON o.id=s.order_id WHERE o.user_id=$1`, [user.id]),
    ]);
    const statuses = new Map(shipments.rows.map(row => [row.order_id, row.status]));
    return orders.map(order => ({ ...order, shipping_status: statuses.get(order.id) ?? null }));
  }
  async recentForUser(userId: number, limit = 8) {
    return this.queryOrders(
      "WHERE o.user_id=$1",
      [userId],
      `LIMIT ${Math.min(20, Math.max(1, limit))}`,
    );
  }
  async listAll(
    query: {
      q?: string;
      status?: string;
      sort?: string;
      from?: string;
      to?: string;
      page?: number;
      limit?: number;
    } = {},
  ) {
    const page = Math.max(1, query.page || 1),
      limit = Math.min(100, Math.max(1, query.limit || 20)),
      params = [
        query.q?.trim() || null,
        query.status || null,
        query.from || null,
        query.to || null,
      ];
    const where = `WHERE ($1::text IS NULL OR o.id::text=$1 OR o.customer_name ILIKE '%'||$1||'%' OR u.email ILIKE '%'||$1||'%' OR o.phone ILIKE '%'||$1||'%' OR EXISTS(SELECT 1 FROM order_items sx WHERE sx.order_id=o.id AND sx.title ILIKE '%'||$1||'%')) AND ($2::text IS NULL OR o.status=$2) AND ($3::date IS NULL OR o.created_at::date >= $3::date) AND ($4::date IS NULL OR o.created_at::date <= $4::date)`;
    const order =
      query.sort === "oldest"
        ? "o.created_at ASC"
        : query.sort === "total_desc"
          ? "o.total DESC"
          : query.sort === "total_asc"
            ? "o.total ASC"
            : "o.created_at DESC";
    const [records, count] = await Promise.all([
      this.queryOrders(
        where,
        [...params, limit, (page - 1) * limit],
        `ORDER BY ${order} LIMIT $5 OFFSET $6`,
      ),
      this.db.query(
        `SELECT COUNT(*)::int total FROM orders o JOIN users u ON u.id=o.user_id ${where}`,
        params,
      ),
    ]);
    return { items: records, total: count.rows[0].total, page, limit };
  }
  async detail(id: number, user: SessionUser) {
    const rows = await this.queryOrders(
      user.role === "admin"
        ? "WHERE o.id=$1"
        : "WHERE o.id=$1 AND o.user_id=$2",
      user.role === "admin" ? [id] : [id, user.id],
    );
    if (!rows[0]) throw new NotFoundException("Không tìm thấy đơn hàng");
    const history = await this.db.query(
      `SELECT h.id,h.from_status,h.to_status,h.reason,h.created_at,u.name actor_name,u.email actor_email FROM order_status_history h LEFT JOIN users u ON u.id=h.changed_by_user_id WHERE h.order_id=$1 ORDER BY h.created_at,h.id`,
      [id],
    );
    return { ...rows[0], status_history: history.rows };
  }
  setStatus(
    id: number,
    status: Exclude<OrderStatus, "pending">,
    actorId?: number,
    reason = "",
  ) {
    return this.transition(id, status, actorId, reason);
  }
  cancelOwned(user: SessionUser, id: number, reason: string) {
    return this.transition(id, "cancelled", user.id, reason, user.id);
  }
  async requestCancellation(user: SessionUser, id: number, reason: string) {
    const value = reason.trim();
    if (!value)
      throw new BadRequestException("Vui lòng nhập lý do yêu cầu hủy");
    const result = await this.db.query(
      `INSERT INTO order_cancellation_requests(order_id,user_id,reason) SELECT id,user_id,$3 FROM orders WHERE id=$1 AND user_id=$2 AND status='approved' RETURNING *`,
      [id, user.id, value],
    );
    if (!result.rows[0])
      throw new BadRequestException("Chỉ có thể yêu cầu hủy đơn đã duyệt");
    return result.rows[0];
  }
  async reviewCancellation(
    id: number,
    approve: boolean,
    actorId: number,
    note = "",
  ) {
    const client = await this.db.connect();
    try {
      await client.query("BEGIN");
      const req = (
        await client.query(
          `SELECT r.*,o.status order_status FROM order_cancellation_requests r JOIN orders o ON o.id=r.order_id WHERE r.id=$1 FOR UPDATE OF r,o`,
          [id],
        )
      ).rows[0];
      if (!req) throw new NotFoundException("Không tìm thấy yêu cầu hủy");
      if (req.status !== "pending") {
        await client.query("COMMIT");
        return req;
      }
      if (!approve) {
        await client.query(
          `UPDATE order_cancellation_requests SET status='rejected',reviewed_by=$2,review_note=$3,reviewed_at=NOW() WHERE id=$1`,
          [id, actorId, note || null],
        );
        await client.query("COMMIT");
        return { success: true, status: "rejected" };
      }
      if (req.order_status !== "approved")
        throw new BadRequestException(
          "Đơn hàng không còn ở trạng thái đã duyệt",
        );
      await this.cancelLocked(
        client,
        req.order_id,
        actorId,
        note || req.reason,
      );
      await client.query(
        `UPDATE order_cancellation_requests SET status='approved',reviewed_by=$2,review_note=$3,reviewed_at=NOW() WHERE id=$1`,
        [id, actorId, note || null],
      );
      await client.query("COMMIT");
      return { success: true, status: "approved" };
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }
  // Shipping joins its event/status update and completion side effects in one transaction.
  // OrdersModule does not depend on ShippingModule.
  async completeDeliveredShipment(client: PoolClient, id: number) {
    const shipment = (await client.query("SELECT status FROM shipments WHERE order_id=$1", [id])).rows[0];
    if (shipment?.status !== "DELIVERED")
      throw new BadRequestException("Shipment must be delivered before completing the order");
    await this.transitionInTransaction(client, id, "completed", undefined, "Shipment delivered");
  }

  private async transition(
    id: number,
    status: Exclude<OrderStatus, "pending">,
    actorId?: number,
    reason = "",
    ownerId?: number,
  ) {
    const client = await this.db.connect();
    try {
      await client.query("BEGIN");
      await this.transitionInTransaction(client, id, status, actorId, reason, ownerId);
      await client.query("COMMIT");
      return this.queryOne(id);
    } catch (error) {
      await client.query("ROLLBACK");
      throw error;
    } finally {
      client.release();
    }
  }

  private async transitionInTransaction(
    client: PoolClient,
    id: number,
    status: Exclude<OrderStatus, "pending">,
    actorId?: number,
    reason = "",
    ownerId?: number,
  ) {
    const result = await client.query(
      `SELECT id,user_id,status,inventory_reserved,payment_method,bluk_status FROM orders WHERE id=$1${ownerId ? " AND user_id=$2" : ""} FOR UPDATE`,
      ownerId ? [id, ownerId] : [id],
    );
    const order = result.rows[0];
    if (!order) throw new NotFoundException("Không tìm thấy đơn hàng");
    if (status === "completed") {
      const shipment = (await client.query("SELECT status FROM shipments WHERE order_id=$1", [id])).rows[0];
      if (shipment && shipment.status !== "DELIVERED")
        throw new BadRequestException("Shipment must be delivered before completing the order");
    }
    if (order.status === status) {
      return;
    }
    if (["rejected", "completed", "cancelled"].includes(order.status))
      throw new BadRequestException(
        "Đơn hàng đã kết thúc, không thể đổi trạng thái",
      );
    if (ownerId && !(order.status === "pending" && status === "cancelled"))
      throw new BadRequestException(
        "Đơn đã duyệt chỉ có thể gửi yêu cầu hủy",
      );
    if (status === "approved") {
      if (order.bluk_status === 'reserved')
        throw new BadRequestException('Cần hoàn tất thanh toán trước khi duyệt đơn dùng Bluk.');
      if (order.status !== "pending")
        throw new BadRequestException("Chỉ có thể duyệt đơn đang chờ");
    } else if (status === "rejected") {
      if (order.status !== "pending")
        throw new BadRequestException("Chỉ có thể từ chối đơn đang chờ");
      await this.releaseAndRefund(
        client,
        order,
        id,
        actorId,
        reason || "Đơn bị từ chối",
      );
    } else if (status === "completed") {
      if (order.status !== "approved")
        throw new BadRequestException("Cần duyệt đơn trước khi hoàn tất");
      if (
        (
          await client.query(
            `SELECT 1 FROM order_cancellation_requests WHERE order_id=$1 AND status='pending'`,
            [id],
          )
        ).rows[0]
      )
        throw new BadRequestException(
          "Cần xử lý yêu cầu hủy trước khi hoàn tất",
        );
      await this.recommendations.recordCompletedOrder(
        client,
        order.user_id,
        id,
      );
      if (order.payment_method === "cod")
        await this.payments.markCodPaid(client, id);
    } else if (status === "cancelled") {
      if (!["pending", "approved"].includes(order.status))
        throw new BadRequestException("Không thể hủy đơn ở trạng thái này");
      await this.releaseAndRefund(
        client,
        order,
        id,
        actorId,
        reason || "Đơn đã hủy",
      );
    }
    await client.query(
      `UPDATE orders SET status=$1,updated_at=NOW(),cancelled_at=CASE WHEN $5::boolean THEN NOW() ELSE cancelled_at END,cancel_reason=CASE WHEN $5::boolean THEN $3 ELSE cancel_reason END,cancelled_by=CASE WHEN $5::boolean THEN $4 ELSE cancelled_by END WHERE id=$2`,
      [status, id, reason || null, actorId || null, status === "cancelled"],
    );
    if (status === "completed")
      await this.vip.reconcile(client, order.user_id);
    await this.appendHistory(
      client,
      id,
      order.status,
      status,
      reason || null,
      actorId,
    );
  }
  private async releaseAndRefund(
    client: PoolClient,
    order: any,
    id: number,
    actorId: number | undefined,
    reason: string,
  ) {
    if (order.inventory_reserved) {
      const items = (
        await client.query(
          "SELECT book_id,quantity FROM order_items WHERE order_id=$1 AND book_id IS NOT NULL ORDER BY book_id",
          [id],
        )
      ).rows;
      await this.inventory.restoreForCancellation(
        client,
        items,
        id,
        actorId,
        reason,
      );
      await client.query(
        "UPDATE orders SET inventory_reserved=FALSE WHERE id=$1",
        [id],
      );
    }
    await settleOrderBluk(client, id, "return");
    await this.payments.cancelActive(client, id, reason);
    await this.refunds.creditForOrder(client, id, order.user_id, reason);
  }
  private async cancelLocked(
    client: PoolClient,
    id: number,
    actorId: number,
    reason: string,
  ) {
    const order = (
      await client.query(
        "SELECT id,user_id,status,inventory_reserved,payment_method FROM orders WHERE id=$1 FOR UPDATE",
        [id],
      )
    ).rows[0];
    await this.releaseAndRefund(client, order, id, actorId, reason);
    await client.query(
      `UPDATE orders SET status='cancelled',inventory_reserved=FALSE,cancelled_at=NOW(),cancel_reason=$2,cancelled_by=$3,updated_at=NOW() WHERE id=$1`,
      [id, reason, actorId],
    );
    await this.appendHistory(
      client,
      id,
      order.status,
      "cancelled",
      reason,
      actorId,
    );
  }
  private appendHistory(
    client: PoolClient,
    orderId: number,
    from: OrderStatus | null,
    to: OrderStatus,
    reason: string | null,
    actorId?: number,
  ) {
    return client.query(
      "INSERT INTO order_status_history(order_id,from_status,to_status,reason,changed_by_user_id) VALUES($1,$2,$3,$4,$5)",
      [orderId, from, to, reason, actorId || null],
    );
  }
  private async queryOne(id: number) {
    const rows = await this.queryOrders("WHERE o.id=$1", [id]);
    if (!rows[0]) throw new NotFoundException("Không tìm thấy đơn hàng");
    const history = await this.db.query(
      `SELECT h.id,h.from_status,h.to_status,h.reason,h.created_at,u.name actor_name,u.email actor_email FROM order_status_history h LEFT JOIN users u ON u.id=h.changed_by_user_id WHERE h.order_id=$1 ORDER BY h.created_at,h.id`,
      [id],
    );
    return { ...rows[0], status_history: history.rows };
  }
  private async queryOrders(
    where: string,
    params: unknown[],
    suffix = "ORDER BY o.created_at DESC",
  ) {
    const result = await this.db.query(
      `SELECT o.id,o.user_id,o.customer_name,o.phone,o.address,o.note,o.gross_subtotal::float8 gross_subtotal,o.promotion_discount_amount::float8 promotion_discount,o.vip_discount_amount::float8 vip_discount,o.total_discount::float8 total_discount,o.total::float8 total,o.total::float8 amount_before_bluk,o.bluk_used::float8 bluk_used,o.bluk_status,o.cash_payable::float8 cash_payable,COALESCE((SELECT p.amount::float8 FROM payments p WHERE p.order_id=o.id AND p.status='paid'),0) cash_paid,CASE WHEN o.vip_tier_code_snapshot IS NULL THEN NULL ELSE json_build_object('tierCode',o.vip_tier_code_snapshot,'tierName',o.vip_tier_name_snapshot,'tierLevel',o.vip_tier_level_snapshot,'discountPercent',o.vip_discount_percent_snapshot::float8,'discountAmount',o.vip_discount_amount::float8) END vip,o.status,o.payment_method,o.payment_deadline_at,o.created_at,o.updated_at,o.shipping_recipient_name,o.shipping_phone,o.shipping_address_line,o.shipping_ward,o.shipping_district,o.shipping_province,o.shipping_note,o.cancelled_at,o.cancel_reason,u.email,u.name user_name,(SELECT json_build_object('id',p.id,'provider',p.provider,'method',p.method,'amount',p.amount::int,'status',p.status,'paidAt',p.paid_at,'expiresAt',p.expires_at) FROM payments p WHERE p.order_id=o.id ORDER BY (p.status='paid') DESC,p.created_at DESC,p.id DESC LIMIT 1) payment,(SELECT row_to_json(cr) FROM (SELECT r.id,r.reason,r.status,r.review_note,r.created_at,r.reviewed_at FROM order_cancellation_requests r WHERE r.order_id=o.id ORDER BY r.created_at DESC LIMIT 1) cr) cancellation_request,(SELECT row_to_json(rr) FROM (SELECT r.id,r.amount::int,r.reason,r.status,r.created_at FROM refunds r WHERE r.order_id=o.id) rr) refund,COALESCE(json_agg(json_build_object('bookId',oi.book_id,'title',oi.title,'author',b.author,'price',oi.price::float8,'quantity',oi.quantity,'grossLineTotal',oi.gross_line_total::float8,'promotionDiscountAmount',oi.promotion_discount_amount::float8,'vipDiscountAmount',oi.vip_discount_amount::float8,'discountAmount',oi.discount_amount::float8,'netLineTotal',oi.net_line_total::float8,'imageUrl',COALESCE((SELECT bi.url FROM book_images bi WHERE bi.book_id=oi.book_id ORDER BY bi.sort_order,bi.id LIMIT 1),b.image_url),'review',(SELECT json_build_object('id',r.id,'rating',r.rating,'comment',r.comment,'createdAt',r.created_at,'updatedAt',r.updated_at,'editCount',r.edit_count,'canEdit',r.edit_count=0,'editedAt',r.edited_at) FROM reviews r WHERE r.user_id=o.user_id AND r.book_id=oi.book_id)) ORDER BY oi.id) FILTER(WHERE oi.id IS NOT NULL),'[]') items,CASE WHEN op.id IS NULL THEN NULL ELSE json_build_object('code',op.code_snapshot,'name',op.name_snapshot,'discountType',op.discount_type_snapshot,'discountValue',op.discount_value_snapshot::float8,'maximumDiscount',op.maximum_discount_snapshot::float8,'minimumOrderAmount',op.minimum_order_amount_snapshot::float8,'scope',op.scope_snapshot,'eligibleAmount',op.eligible_amount::float8,'discountAmount',op.discount_amount::float8,'evaluatedAt',op.evaluated_at) END promotion FROM orders o JOIN users u ON u.id=o.user_id LEFT JOIN order_items oi ON oi.order_id=o.id LEFT JOIN books b ON b.id=oi.book_id LEFT JOIN order_promotions op ON op.order_id=o.id ${where} GROUP BY o.id,u.email,u.name,op.id ${suffix}`,
      params,
    );
    return result.rows;
  }
}
