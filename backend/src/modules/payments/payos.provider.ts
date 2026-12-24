import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { PayOS } from "@payos/node";

export type PayOSWebhookBody = {
  code: string;
  desc: string;
  success: boolean;
  data: Record<string, unknown>;
  signature: string;
};

type PayOSError = {
  status?: number;
  code?: string;
  desc?: string;
  message?: string;
  name?: string;
};

@Injectable()
export class PayOSProvider {
  private readonly logger = new Logger(PayOSProvider.name);
  private client?: PayOS;

  constructor(private readonly config: ConfigService) {}

  private sdk() {
    if (this.client) return this.client;

    const clientId = this.config.get<string>("PAYOS_CLIENT_ID")?.trim();
    const apiKey = this.config.get<string>("PAYOS_API_KEY")?.trim();
    const checksumKey = this.config.get<string>("PAYOS_CHECKSUM_KEY")?.trim();
    const missing = [
      !clientId && "PAYOS_CLIENT_ID",
      !apiKey && "PAYOS_API_KEY",
      !checksumKey && "PAYOS_CHECKSUM_KEY",
    ].filter((name): name is string => Boolean(name));

    if (missing.length > 0) {
      throw new ServiceUnavailableException({
        code: "PAYOS_CONFIG_MISSING",
        message: "payOS chưa được cấu hình đầy đủ",
        missing,
      });
    }

    this.client = new PayOS({
      clientId,
      apiKey,
      checksumKey,
      timeout: 15000,
      maxRetries: 1,
      logger: null,
    });
    return this.client;
  }

  async create(input: {
    orderCode: number;
    amount: number;
    description: string;
    returnUrl: string;
    cancelUrl: string;
    expiredAt: number;
    items: { name: string; quantity: number; price: number }[];
  }) {
    const sdk = this.sdk();

    try {
      return await sdk.paymentRequests.create(input);
    } catch (error) {
      const safeError = error as PayOSError;
      this.logger.error("payOS payment-link creation failed", {
        status: safeError.status,
        code: safeError.code,
        desc: safeError.desc,
        message: safeError.message,
        name: safeError.name,
      });
      throw new BadGatewayException({
        code: "PAYOS_CREATE_FAILED",
        message:
          "Không thể tạo liên kết thanh toán payOS. Bạn có thể thử lại khi đơn còn hạn.",
      });
    }
  }

  async verify(body: PayOSWebhookBody) {
    try {
      const data = await this.sdk().webhooks.verify(body as never);
      if (!Number.isSafeInteger(data.orderCode) || data.orderCode <= 0 ||
          !Number.isSafeInteger(data.amount) || data.amount <= 0 ||
          typeof data.code !== "string" || !data.code.trim() || data.currency !== "VND") {
        throw new Error("Incomplete or invalid signed payment data");
      }
      return data;
    } catch {
      throw new BadGatewayException("Chữ ký webhook payOS không hợp lệ");
    }
  }

  async cancel(orderCode: number, reason: string) {
    try {
      await this.sdk().paymentRequests.cancel(orderCode, reason);
    } catch {
      /* local state remains authoritative; provider may already be terminal */
    }
  }
}
