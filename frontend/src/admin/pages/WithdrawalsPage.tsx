import { Landmark } from "lucide-react";
import { useEffect, useState } from "react";
import { BankLogo, findBank } from "../../components/BankLogo";
import { adminApi } from "../api";
import { ErrorState, Loading, money } from "../components/Common";
import type { AdminWithdrawal } from "../types";

const statusLabel = { pending: "Đang xử lý", completed: "Hoàn thành", rejected: "Bị từ chối" };
export function WithdrawalsPage() {
  const [items, setItems] = useState<AdminWithdrawal[] | null>(null);
  const [error, setError] = useState("");
  const load = () => adminApi.withdrawals().then(setItems).catch(reason => setError(reason.message));
  useEffect(() => { void load(); }, []);
  const act = async (id: number, status: "completed" | "rejected") => {
    if (status === "completed" && !confirm("Xác nhận bạn đã chuyển tiền thủ công cho khách hàng?")) return;
    const note = prompt(status === "completed" ? "Ghi chú / mã giao dịch ngân hàng (tùy chọn)" : "Lý do từ chối") || "";
    try { await adminApi.reviewWithdrawal(id, status, note, status === "completed" ? note : ""); await load(); }
    catch (reason) { setError((reason as Error).message); }
  };
  if (!items) return error ? <ErrorState message={error}/> : <Loading/>;
  return <div><header className="bo-page-head"><div><span className="bo-overline">TÀI CHÍNH</span><h1>Yêu cầu rút tiền</h1><p>Đối soát thông tin snapshot và chuyển khoản thủ công ngoài BlueBook.</p></div></header>{error && <ErrorState message={error}/>}<section className="bo-withdrawal-list">{items.length ? items.map(withdrawal => <article className="bo-withdrawal-card" key={withdrawal.id}><header><div><span className="bo-overline">YÊU CẦU RÚT TIỀN</span><h2>#{`WD${String(withdrawal.id).padStart(4, "0")}`}</h2></div><em className={`bo-status ${withdrawal.status}`}>{statusLabel[withdrawal.status]}</em></header><div className="bo-withdrawal-grid"><div><span>Khách hàng</span><b>{withdrawal.customer_name}</b><small>{withdrawal.email}</small></div><div><span>Số tiền</span><strong>{money.format(Number(withdrawal.amount))}</strong></div><div className="bo-withdrawal-bank"><span>Ngân hàng</span><div>{findBank(withdrawal.bank_code_snapshot) ? <BankLogo code={withdrawal.bank_code_snapshot} name={withdrawal.bank_name_snapshot}/> : <span className="bo-bank-fallback"><Landmark/></span>}<b>{withdrawal.bank_name_snapshot}</b></div></div><div><span>Tên chủ tài khoản</span><b>{withdrawal.account_holder_name_snapshot}</b></div><div className="bo-account-number"><span>Số tài khoản</span><b>{withdrawal.account_number_snapshot}</b></div><div><span>Ngày yêu cầu</span><b>{new Date(withdrawal.requested_at).toLocaleString("vi-VN")}</b></div></div>{withdrawal.status === "pending" && <footer><button className="bo-danger-outline" onClick={() => void act(withdrawal.id, "rejected")}>Từ chối</button><button className="bo-primary" onClick={() => void act(withdrawal.id, "completed")}>Đánh dấu đã chuyển</button></footer>}</article>) : <div className="bo-state">Chưa có yêu cầu rút tiền nào.</div>}</section></div>;
}
