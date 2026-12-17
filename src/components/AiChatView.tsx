import React, { useEffect, useRef, useState } from 'react';
import { Bot, KeyRound, Send, Sparkles, Trash2, User } from 'lucide-react';
import {
  buildFinancialContext,
  ChatMessage,
  getSavedDeepSeekKey,
  saveDeepSeekKey,
  sendDeepSeekMessage,
} from '../services/deepseek';
import { AppData, CreditCardAccount, FinancialSummary } from '../types/finance';
import { formatMonthLabel } from '../utils/currency';
import { SimulatedPlanItem } from '../utils/simulation';

interface AiChatViewProps {
  appData: AppData;
  selectedMonth: string;
  summary: FinancialSummary;
  creditCards: CreditCardAccount[];
  simulatedPlans: SimulatedPlanItem[];
  onNotify: (msg: string) => void;
}

const QUICK_PROMPTS = [
  'Qual o valor da conta de Luz nos meses 11 e 12?',
  'Analise meu orçamento deste mês e me dê 3 dicas práticas.',
  'Se eu fizer uma compra de R$ 2.400 em 12x no cartão, como ficam os próximos meses?',
  'Qual é o melhor mês futuro para eu assumir uma nova parcela?',
];

export const AiChatView: React.FC<AiChatViewProps> = ({
  appData,
  selectedMonth,
  summary,
  creditCards,
  simulatedPlans,
  onNotify,
}) => {
  const [apiKey, setApiKey] = useState<string>(() => getSavedDeepSeekKey());
  const [keyDraft, setKeyDraft] = useState<string>(() => getSavedDeepSeekKey());
  const [showKeyConfig, setShowKeyConfig] = useState<boolean>(() => !getSavedDeepSeekKey());

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const listEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    listEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    saveDeepSeekKey(keyDraft);
    const saved = keyDraft.trim();
    setApiKey(saved);
    setErrorMsg('');
    if (saved) {
      setShowKeyConfig(false);
      onNotify('Chave DeepSeek salva localmente no navegador!');
    } else {
      onNotify('Chave DeepSeek removida.');
    }
  };

  const handleSend = async (customText?: string) => {
    const text = (customText ?? input).trim();
    if (!text || loading) return;

    if (!apiKey) {
      setShowKeyConfig(true);
      setErrorMsg('Cole sua chave DeepSeek abaixo para conversar com a IA.');
      return;
    }

    const nextMessages: ChatMessage[] = [...messages, { role: 'user', content: text }];
    setMessages(nextMessages);
    if (!customText) setInput('');
    setErrorMsg('');
    setLoading(true);

    try {
      const recentUserContext = [
        ...messages.filter((m) => m.role === 'user').slice(-1).map((m) => m.content),
        text,
      ].join(' | ');
      const dynamicContext = buildFinancialContext(
        appData,
        selectedMonth,
        summary,
        creditCards,
        simulatedPlans,
        recentUserContext,
      );
      const reply = await sendDeepSeekMessage(apiKey, nextMessages, dynamicContext);
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Falha ao consultar a IA DeepSeek.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="page-stack">
      {/* Cabeçalho e Configuração da Chave */}
      <section className="card">
        <div className="card-header" style={{ marginBlockEnd: showKeyConfig ? '0.75rem' : 0 }}>
          <div>
            <h2 className="card-title">
              <Bot size={20} className="text-primary" />
              <span>Consultor Financeiro IA (DeepSeek)</span>
            </h2>
            <p style={{ margin: '0.25rem 0 0', fontSize: '0.84rem', color: 'var(--text-soft)' }}>
              Conectado a todos os meses, lançamentos e compras de cartão salvos (mês atual: {formatMonthLabel(selectedMonth)}).
            </p>
          </div>
          <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setShowKeyConfig((v) => !v)}
            >
              <KeyRound size={14} />
              <span>{apiKey ? 'Alterar chave' : 'Configurar chave'}</span>
            </button>
            {messages.length > 0 && (
              <button
                type="button"
                className="btn btn-sm btn-soft-danger"
                onClick={() => {
                  setMessages([]);
                  setErrorMsg('');
                }}
              >
                <Trash2 size={14} />
                <span>Limpar chat</span>
              </button>
            )}
          </div>
        </div>

        {showKeyConfig && (
          <form
            onSubmit={handleSaveKey}
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '0.5rem',
              alignItems: 'flex-end',
              padding: '0.75rem',
              background: 'var(--surface-muted)',
              borderRadius: 'var(--radius-sm)',
            }}
          >
            <div className="form-field" style={{ flex: '1 1 260px' }}>
              <label htmlFor="deepseek-key-input" className="form-label">
                Chave API DeepSeek (salva apenas neste navegador)
              </label>
              <input
                id="deepseek-key-input"
                type="password"
                className="input"
                placeholder="sk-..."
                value={keyDraft}
                onChange={(e) => setKeyDraft(e.target.value)}
                autoComplete="off"
              />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" style={{ minHeight: '40px' }}>
              Salvar chave
            </button>
          </form>
        )}
      </section>

      {/* Sugestões rápidas */}
      <section className="card" style={{ padding: '0.85rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.5rem', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-soft)' }}>
          <Sparkles size={14} className="text-primary" />
          <span>Perguntas rápidas</span>
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.4rem' }}>
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              className="pill"
              disabled={loading}
              onClick={() => void handleSend(prompt)}
            >
              {prompt}
            </button>
          ))}
        </div>
      </section>

      {/* Área do Chat */}
      <section className="card" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
        <div
          style={{
            minHeight: '260px',
            maxHeight: '460px',
            overflowY: 'auto',
            display: 'flex',
            flexDirection: 'column',
            gap: '0.65rem',
            padding: '0.25rem',
          }}
        >
          {messages.length === 0 ? (
            <div style={{ margin: 'auto', textAlign: 'center', color: 'var(--text-soft)', maxWidth: '460px', padding: '1.5rem 0.5rem' }}>
              <Bot size={32} style={{ opacity: 0.55, marginBottom: '0.5rem' }} />
              <p style={{ margin: 0, fontSize: '0.9rem' }}>
                Pergunte sobre seu orçamento, peça dicas para economizar ou simule uma compra parcelada no cartão de crédito.
              </p>
            </div>
          ) : (
            messages.map((msg, idx) => {
              const isUser = msg.role === 'user';
              return (
                <div
                  key={idx}
                  style={{
                    alignSelf: isUser ? 'flex-end' : 'flex-start',
                    maxWidth: '88%',
                    background: isUser ? 'var(--primary)' : 'var(--surface-muted)',
                    color: isUser ? '#fff' : 'var(--text)',
                    padding: '0.7rem 0.9rem',
                    borderRadius: 'var(--radius-md)',
                    whiteSpace: 'pre-wrap',
                    fontSize: '0.9rem',
                    lineHeight: 1.5,
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      opacity: 0.85,
                      marginBottom: '0.25rem',
                    }}
                  >
                    {isUser ? <User size={13} /> : <Bot size={13} />}
                    <span>{isUser ? 'Você' : 'DeepSeek IA'}</span>
                  </div>
                  <div>{msg.content}</div>
                </div>
              );
            })
          )}

          {loading && (
            <div
              style={{
                alignSelf: 'flex-start',
                background: 'var(--surface-muted)',
                padding: '0.65rem 0.9rem',
                borderRadius: 'var(--radius-md)',
                fontSize: '0.86rem',
                color: 'var(--text-soft)',
              }}
            >
              Analisando seu orçamento com DeepSeek...
            </div>
          )}
          <div ref={listEndRef} />
        </div>

        {errorMsg && (
          <div className="text-danger" role="alert" style={{ fontSize: '0.84rem', fontWeight: 600 }}>
            {errorMsg}
          </div>
        )}

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleSend();
          }}
          style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}
        >
          <label htmlFor="ai-chat-input" className="visually-hidden">
            Digite sua pergunta financeira
          </label>
          <input
            id="ai-chat-input"
            type="text"
            className="input"
            placeholder="Ex.: Posso parcelar um celular de R$ 3.000 em 10x?"
            value={input}
            disabled={loading}
            onChange={(e) => setInput(e.target.value)}
            style={{ flex: 1 }}
          />
          <button type="submit" className="btn btn-primary" disabled={loading || !input.trim()}>
            <Send size={16} />
            <span>Enviar</span>
          </button>
        </form>
      </section>
    </div>
  );
};
