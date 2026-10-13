export type PromotionScope = 'order' | 'book' | 'category';
export type DiscountType = 'percentage' | 'fixed';

export interface PricingInputLine {
  bookId: number;
  categoryId: number;
  unitPrice: number;
  quantity: number;
}

export interface PromotionRule {
  id: number;
  code: string;
  name: string;
  discountType: DiscountType;
  discountValueHundredths: number;
  maximumDiscount: number | null;
  minimumOrderAmount: number;
  scope: PromotionScope;
  bookIds: number[];
  categoryIds: number[];
}

export interface VipPricingRule { tierCode:string;tierName:string;tierLevel:number;discountPercentHundredths:number }

export interface PricingLine extends PricingInputLine {
  grossLineTotal: number;
  promotionDiscountAmount: number;
  vipDiscountAmount: number;
  discountAmount: number;
  netLineTotal: number;
  eligible: boolean;
}

export interface PricingResult {
  grossSubtotal: number;
  eligibleAmount: number;
  promotionDiscount: number;
  vipDiscount: number;
  totalDiscount: number;
  finalTotal: number;
  lines: PricingLine[];
}

const eligibleFor = (line: PricingInputLine, promotion?: PromotionRule) => !promotion ||
  promotion.scope === 'order' ||
  (promotion.scope === 'book' && promotion.bookIds.includes(line.bookId)) ||
  (promotion.scope === 'category' && promotion.categoryIds.includes(line.categoryId));

export function calculatePricing(input: PricingInputLine[], promotion?: PromotionRule, vip?:VipPricingRule): PricingResult {
  const lines = input.map(line => ({
    ...line,
    grossLineTotal: line.unitPrice * line.quantity,
    promotionDiscountAmount: 0,
    vipDiscountAmount: 0,
    discountAmount: 0,
    netLineTotal: line.unitPrice * line.quantity,
    eligible: eligibleFor(line, promotion),
  }));
  if(promotion && promotion.scope!=='order' && lines.some(line=>!line.eligible)) throw new Error('PROMOTION_SCOPE_MISMATCH');
  const grossSubtotal = lines.reduce((sum, line) => sum + line.grossLineTotal, 0);
  const eligible = lines.filter(line => line.eligible);
  const eligibleAmount = promotion ? eligible.reduce((sum, line) => sum + line.grossLineTotal, 0) : grossSubtotal;
  if (promotion&&grossSubtotal < promotion.minimumOrderAmount) throw new Error('PROMOTION_MINIMUM_NOT_MET');
  if (promotion&&eligibleAmount <= 0) throw new Error('PROMOTION_NOT_ELIGIBLE');

  // discountValueHundredths stores percentage with two decimal places (e.g. 12.50% = 1250).
  const raw = !promotion?0:promotion.discountType === 'percentage'
    ? Math.floor((eligibleAmount * promotion.discountValueHundredths + 5000) / 10000)
    : promotion.discountValueHundredths;
  const promotionDiscount = promotion?Math.min(raw, promotion.maximumDiscount ?? raw, eligibleAmount, grossSubtotal):0;

  // Largest-remainder proportional allocation; bookId is the deterministic tie-breaker.
  const allocations = eligible.map(line => {
    const numerator = promotionDiscount * line.grossLineTotal;
    return { line, amount: eligibleAmount ? Math.floor(numerator / eligibleAmount) : 0, remainder: eligibleAmount ? numerator % eligibleAmount : 0 };
  });
  let remainder = promotionDiscount - allocations.reduce((sum, item) => sum + item.amount, 0);
  allocations.sort((a, b) => b.remainder - a.remainder || a.line.bookId - b.line.bookId);
  for (let index = 0; index < remainder; index += 1) allocations[index].amount += 1;
  for (const allocation of allocations) {
    allocation.line.promotionDiscountAmount = allocation.amount;
    allocation.line.discountAmount = allocation.amount;
    allocation.line.netLineTotal = allocation.line.grossLineTotal - allocation.amount;
  }
  const postPromotionSubtotal=grossSubtotal-promotionDiscount;
  const vipRaw=vip?Math.floor((postPromotionSubtotal*vip.discountPercentHundredths+5000)/10000):0;
  const vipDiscount=Math.min(vipRaw,postPromotionSubtotal);
  const vipAllocations=lines.filter(line=>line.netLineTotal>0).map(line=>{const numerator=vipDiscount*line.netLineTotal;return {line,amount:postPromotionSubtotal?Math.floor(numerator/postPromotionSubtotal):0,remainder:postPromotionSubtotal?numerator%postPromotionSubtotal:0}});
  remainder=vipDiscount-vipAllocations.reduce((sum,item)=>sum+item.amount,0);
  vipAllocations.sort((a,b)=>b.remainder-a.remainder||a.line.bookId-b.line.bookId);
  for(let index=0;index<remainder;index+=1)vipAllocations[index].amount+=1;
  for(const allocation of vipAllocations){allocation.line.vipDiscountAmount=allocation.amount;allocation.line.discountAmount+=allocation.amount;allocation.line.netLineTotal-=allocation.amount}
  const totalDiscount=promotionDiscount+vipDiscount;
  return {grossSubtotal,eligibleAmount,promotionDiscount,vipDiscount,totalDiscount,finalTotal:grossSubtotal-totalDiscount,lines};
}

export function moneyToVnd(value: string | number): number {
  const text = String(value).trim();
  const match = text.match(/^(\d+)(?:\.(\d+))?$/);
  if (!match) throw new Error(`Invalid monetary value: ${text}`);
  const fraction = (match[2] || '').padEnd(3, '0');
  return Number(match[1]) + (Number(fraction[0] || 0) >= 5 ? 1 : 0);
}

export function percentageToHundredths(value: string | number): number {
  const text = String(value).trim();
  const [whole, fraction = ''] = text.split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0').slice(0, 2));
}
