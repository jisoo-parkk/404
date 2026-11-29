import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import { getAccounts } from "../api";

// 내 계정 추가하기: 아이디를 입력하고 본인 계정이라고 확인하면 추가
export default function AddAccount({ myIds, onAdd, onCancel }) {
  const [all, setAll] = useState(null); // 백엔드 계정 목록 (null = 불러오는 중)
  const [username, setUsername] = useState(""); // 입력한 아이디
  const [agreed, setAgreed] = useState(false);

  useEffect(() => {
    getAccounts()
      .then((list) => setAll(list.filter((a) => a.valid)))
      .catch((err) => {
        toast.error(err.message);
        setAll([]);
      });
  }, []);

  function handleAdd() {
    const name = username.trim().replace(/^@/, "").toLowerCase();
    const found = (all ?? []).find((a) => a.username.toLowerCase() === name);
    if (!found) {
      toast.error("계정을 찾을 수 없어요. 아이디를 확인해 주세요.");
      return;
    }
    if (myIds.includes(found.account_id)) {
      toast.error("이미 추가한 계정이에요.");
      return;
    }
    onAdd(found);
  }

  const ready = agreed && username.trim() && all !== null;

  return (
    <section className="stack">
      <button type="button" className="btn-text" onClick={onCancel}>
        ← 내 계정 목록
      </button>

      <div className="card">
        <h3>내 계정 추가하기</h3>

        <label className="field-label" htmlFor="username">
          인스타그램 아이디
        </label>
        <input
          id="username"
          className="text-input"
          placeholder="@아이디"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && ready && handleAdd()}
          autoComplete="off"
        />

        <label className="consent">
          <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} />
          이 계정은 내가 운영하는 본인 계정입니다
        </label>
        <p className="sub">본인 계정만 추가할 수 있어요. 다른 사람의 계정은 점검하지 않아요.</p>

        <button type="button" className="btn-primary" onClick={handleAdd} disabled={!ready}>
          추가하기
        </button>
      </div>
    </section>
  );
}