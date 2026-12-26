import { useState, useEffect, useCallback } from 'react';
import { Crown, Sparkles, CheckCircle2, CreditCard } from 'lucide-react';
import { CandidateProfile } from '../candidate/Profile';
import { subscriptionService, type SubscriptionItem } from '../../services/subscription.service';

export function RezulterProfile() {
  const [activeSub, setActiveSub] = useState<SubscriptionItem | null>(null);
  const [history, setHistory] = useState<SubscriptionItem[]>([]);
  const [loadingSub, setLoadingSub] = useState(true);
  const [upgrading, setUpgrading] = useState<'perMonth' | 'perAssessment' | null>(null);
  const [subMsg, setSubMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadSubscription = useCallback(async () => {
    try {
      setLoadingSub(true);
      const res = await subscriptionService.getMySubscription();
      if (res.success && res.data) {
        setActiveSub(res.data.activeSubscription || null);
        setHistory(res.data.history || []);
      }
    } catch {
      // Ignore silent load errors
    } finally {
      setLoadingSub(false);
    }
  }, []);

  useEffect(() => {
    loadSubscription();
  }, [loadSubscription]);

  const handleCheckout = async (type: 'perMonth' | 'perAssessment') => {
    try {
      setUpgrading(type);
      setSubMsg(null);
      const res = await subscriptionService.checkout(type);
      if (res.success) {
        setSubMsg({
          type: 'success',
          text: type === 'perMonth' ? 'Monthly Pro subscription activated!' : '1 Premium Assessment credit added!',
        });
        await loadSubscription();
      }
    } catch (err: any) {
      setSubMsg({ type: 'error', text: err.response?.data?.error || 'Failed to update subscription' });
    } finally {
      setUpgrading(null);
    }
  };

  return (
    <div className="flex flex-col gap-6 sm:gap-8 w-full max-w-[1400px] mx-auto h-full overflow-y-auto pb-12 pr-1 sm:pr-4 custom-scrollbar">
      <CandidateProfile embedded />

      {/* Workspace Subscription & Billing Section */}
      <section className="bg-[#0A0D14] border border-white/5 rounded-[24px] sm:rounded-[32px] p-5 sm:p-8 shadow-2xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h3 className="text-xl font-bold text-white flex items-center gap-2.5">
              <Crown className="w-5 h-5 text-amber-400" />
              Subscription &amp; Premium Plans
            </h3>
            <p className="text-white/40 text-sm mt-1">
              Unlock descriptive AI/RAG auto-grading and advanced exam lockdown features.
            </p>
          </div>

          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-xs font-bold border bg-white/5 border-white/10 text-white">
            {loadingSub ? (
              'Checking plan...'
            ) : activeSub ? (
              <>
                <CheckCircle2 className="w-4 h-4 text-[#00EBD5]" />
                <span className="text-[#00EBD5]">
                  {activeSub.type === 'perMonth'
                    ? `Monthly Pro • Renews ${new Date(activeSub.renewsAt).toLocaleDateString()}`
                    : `Per-Assessment • ${activeSub.remainingCredits} Credit${activeSub.remainingCredits === 1 ? '' : 's'} Left`}
                </span>
              </>
            ) : (
              <span className="text-white/60">Free Plan (MCQ &amp; One-Word Exams)</span>
            )}
          </div>
        </div>

        {subMsg && (
          <div className={`mb-5 px-4 py-2.5 rounded-xl text-xs font-semibold ${
            subMsg.type === 'success' ? 'bg-emerald-500/10 text-emerald-400' : 'bg-red-500/10 text-red-400'
          }`}>
            {subMsg.text}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mb-6">
          <div className="bg-[#12181C] border border-white/10 rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-bold text-white">Per-Assessment Credit</span>
                <span className="text-lg font-extrabold text-[#00EBD5]">$5</span>
              </div>
              <p className="text-xs text-white/50">
                Add 1 premium credit to publish a descriptive AI/RAG or lockdown-enabled assessment.
              </p>
            </div>
            <button
              type="button"
              disabled={upgrading !== null}
              onClick={() => handleCheckout('perAssessment')}
              className="w-full py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <CreditCard className="w-3.5 h-3.5" />
              {upgrading === 'perAssessment' ? 'Processing...' : 'Buy 1 Credit ($5)'}
            </button>
          </div>

          <div className="bg-gradient-to-br from-[#00EBD5]/10 to-[#0072FF]/10 border border-[#00EBD5]/30 rounded-2xl p-5 flex flex-col justify-between gap-4">
            <div>
              <div className="flex items-center justify-between mb-2">
                <span className="text-sm font-bold text-white flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#00EBD5]" /> Monthly Pro Plan
                </span>
                <span className="text-lg font-extrabold text-[#00EBD5]">$95/mo</span>
              </div>
              <p className="text-xs text-white/60">
                Unlimited descriptive exams, AI/RAG grading, and advanced security for 28 days.
              </p>
            </div>
            <button
              type="button"
              disabled={upgrading !== null}
              onClick={() => handleCheckout('perMonth')}
              className="w-full py-2.5 rounded-xl bg-[#00EBD5] hover:brightness-110 text-black text-xs font-bold flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              <Crown className="w-3.5 h-3.5" />
              {upgrading === 'perMonth' ? 'Activating...' : activeSub?.type === 'perMonth' ? 'Extend Monthly Pro ($95)' : 'Upgrade to Monthly Pro ($95)'}
            </button>
          </div>
        </div>

        {history.length > 0 && (
          <div>
            <h4 className="text-xs uppercase font-bold tracking-wider text-white/40 mb-3">Billing History</h4>
            <div className="overflow-x-auto rounded-2xl border border-white/5">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-white/[0.02] border-b border-white/5 text-white/40 uppercase">
                    <th className="py-2.5 px-4">Reference</th>
                    <th className="py-2.5 px-4">Plan</th>
                    <th className="py-2.5 px-4">Amount</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 text-white/75">
                  {history.slice(0, 5).map((item) => (
                    <tr key={item._id}>
                      <td className="py-2.5 px-4 font-mono">{item.paymentRef}</td>
                      <td className="py-2.5 px-4">{item.type === 'perMonth' ? 'Monthly Pro' : 'Per-Assessment'}</td>
                      <td className="py-2.5 px-4 font-bold text-white">${item.amountPaid}</td>
                      <td className="py-2.5 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          item.status === 'ACTIVE' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-white/10 text-white/50'
                        }`}>
                          {item.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-4 text-white/50">{new Date(item.startedAt).toLocaleDateString()}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
