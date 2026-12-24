import type { ReactNode } from 'react';

export type VoucherTone = 'active'|'scheduled'|'expired'|'disabled'|'exhausted'|'user_exhausted'|'used';

type VoucherCardProps = {
  variant: 'discovery'|'picker'|'wallet'|'history';
  benefit: string;
  code: string;
  name: string;
  status: string;
  tone: VoucherTone;
  details: ReactNode;
  footer: ReactNode;
  action?: ReactNode;
  selected?: boolean;
  unavailable?: boolean;
  scopeLabel?: string;
  allowance?: string|null;
};

export function VoucherCard({variant,benefit,code,name,status,tone,details,footer,action,selected=false,unavailable=false,scopeLabel,allowance}:VoucherCardProps){
  if (variant === 'wallet' || variant === 'history') {
    return <article className="version-a-wallet-ticket" data-tone={tone}>
      <div className="version-a-wallet-stub">
        <img src="/bluebook/version-a/account/voucher-ticket.svg" alt=""/>
        <strong>{benefit}</strong>
        <span title={code}>{code}</span>
      </div>
      <div className="version-a-wallet-ticket-body">
        <header><strong>{status}</strong>{allowance && <span>{allowance}</span>}</header>
        <h3>{name}</h3>
        <div>{details}</div>
        <small>{footer}</small>
        {action && <footer>{action}</footer>}
      </div>
    </article>;
  }
  return <article className={`voucher-ticket voucher-ticket--${variant}${selected?' is-selected':''}${unavailable?' is-unavailable':''}`}>
    <div className="voucher-ticket-stub"><strong>{benefit}</strong><small>{scopeLabel ?? 'BLUEBOOK'}</small>{allowance&&<span className="voucher-allowance">{allowance}</span>}</div>
    <div className="voucher-ticket-body">
      {variant==='discovery'?<>
        {status&&<header className="voucher-ticket-status-row"><em className={`voucher-ticket-status ${tone}`}>{status}</em></header>}
        <h3>{name}</h3>
        <div className="voucher-ticket-details">{details}</div>
        <span className="voucher-ticket-code" title={code}>Mã: {code}</span>
      </>:<>
        <header><span className="voucher-ticket-code" title={code}>Mã: {code}</span>{status&&<em className={`voucher-ticket-status ${tone}`}>{status}</em>}</header>
        <h3>{name}</h3>
        <div className="voucher-ticket-details">{details}</div>
      </>}
      <footer><span>{footer}</span>{action&&<div className="voucher-ticket-action">{action}</div>}</footer>
    </div>
  </article>;
}
