import { useState } from "react";
import toast from "react-hot-toast";
import { getAccount, getAccountAnalysis } from "../api";
import { loadMyAccounts, saveMyAccounts } from "../myAccounts";
import MyAccounts from "../results/MyAccounts";
import AddAccount from "../results/AddAccount";
import AccountProfile from "../results/AccountProfile";
import AccountResult from "../results/AccountResult";
import Analyzing from "../results/Analyzing";
import { scrollToSection } from "../scroll";

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms)); // ms만큼 기다리기

export default function AccountCheck() {
  const [step, setStep] = useState("mine"); // "mine" → "add" / "profile" → "result"
  const [myAccounts, setMyAccounts] = useState(loadMyAccounts); // 브라우저에 저장된 내 계정
  const [account, setAccount] = useState(null); // 고른 계정 정보 + 게시물
  const [analysis, setAnalysis] = useState(null); // 점검 결과
  const [loading, setLoading] = useState(false);
  const [phase, setPhase] = useState(null); // 분석 화면: null(안 보임) / "loading" / "done" / "error"
  const [errorMsg, setErrorMsg] = useState("");

  // 목록을 바꿀 때마다 브라우저에도 저장
  function updateMyAccounts(list) {
    setMyAccounts(list);
    saveMyAccounts(list);
  }

  function goStep(next) {
    setStep(next);
    scrollToSection("account", false);
  }

  // 계정 추가
  function addAccount(a) {
    const item = {
      account_id: a.account_id,
      username: a.username,
      display_name: a.display_name,
      thumbnail_url: a.thumbnail_url,
      is_private: a.is_private,
      lastCheck: null,
    };
    updateMyAccounts([item, ...myAccounts]);
    toast.success(`@${a.username} 계정을 추가했어요.`);
    goStep("mine");
  }

  // 목록에서 지우기 (서버의 계정이 지워지는 건 아님)
  function removeAccount(accountId) {
    updateMyAccounts(myAccounts.filter((a) => a.account_id !== accountId));
  }

  // 계정을 골랐을 때: 계정 정보 + 게시물 불러오기
  // 한 번 점검한 계정(lastCheck 있음)은 [계정 점검하기] 없이 바로 결과 화면으로
  // (백엔드에 저장된 결과를 다시 불러오는 것이라 AI를 다시 부르지 않음)
  async function selectAccount(accountId) {
    setLoading(true);
    try {
      const checked = myAccounts.find((a) => a.account_id === accountId)?.lastCheck;
      const info = await getAccount(accountId);
      setAccount(info);
      if (checked) {
        try {
          setAnalysis(await getAccountAnalysis(accountId));
          goStep("result");
          return;
        } catch {
          // 결과를 못 불러오면 게시물 화면으로 (거기서 다시 점검할 수 있음)
        }
      }
      goStep("profile");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }

  // "계정 점검하기": 분석 화면 → 분석 완료(1.8초) → 결과 화면
  async function runAnalysis() {
    setPhase("loading");
    try {
      // 항상 AI로 새로 분석 (실패하면 서버가 저장된 결과로 대신함). 화면이 깜빡이지 않게 최소 1초는 보여 줌
      const [result] = await Promise.all([getAccountAnalysis(account.account_id, true), wait(1000)]);
      setAnalysis(result);
      // 목록 카드에 "마지막 점검" 표시용으로 위험도와 날짜만 저장
      updateMyAccounts(
        myAccounts.map((a) =>
          a.account_id === account.account_id
            ? { ...a, lastCheck: { level: result.overall?.risk_level, at: new Date().toISOString() } }
            : a,
        ),
      );
      setPhase("done");
      await wait(1800);
      setPhase(null);
      goStep("result");
    } catch (err) {
      setErrorMsg(err.message);
      setPhase("error");
    }
  }

  function backToMine() {
    setAccount(null);
    setAnalysis(null);
    goStep("mine");
  }

  return (
    <div className="stack">
      <div className="page-title">
        <h1>계정점검</h1>
        <p>게시물을 하나씩이 아니라, 계정 전체를 종합해 드러나는 위험을 확인해요</p>
      </div>

      {step === "mine" && (
        <MyAccounts
          accounts={myAccounts}
          onAdd={() => goStep("add")}
          onSelect={selectAccount}
          onRemove={removeAccount}
          loading={loading}
        />
      )}

      {step === "add" && (
        <AddAccount
          myIds={myAccounts.map((a) => a.account_id)}
          onAdd={addAccount}
          onCancel={() => goStep("mine")}
        />
      )}

      {step === "profile" && account && (
        <AccountProfile account={account} onAnalyze={runAnalysis} onBack={backToMine} loading={loading} />
      )}

      {step === "result" && analysis && (
        <AccountResult analysis={analysis} account={account} onBack={() => goStep("profile")} onReset={backToMine} />
      )}

      {phase && (
        <Analyzing
          key={phase === "error" ? "error" : "run"}
          status={phase}
          title="계정을 점검하고 있어요"
          hint="게시물을 하나씩 살펴보고 있어요. 1분 정도 걸려요"
          pace={0.02}
          error={errorMsg}
          onRetry={runAnalysis}
          onCancel={() => setPhase(null)}
        />
      )}

      {/* 나중에 추가: 새 게시물 후보 ("올리기 전 점검")
          백엔드 GET /api/accounts/{id}/new-post-candidates 가 이미 있음
          (자세한 내용은 nfront/README.md 참고) */}
    </div>
  );
}
