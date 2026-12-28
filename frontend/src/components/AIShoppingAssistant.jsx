import React, { useEffect, useState, useCallback } from 'react';
import { X, Send, Bot } from 'lucide-react';
import api from '../api/axios';

const QUICK_PROMPTS = [
  'Top rated products',
  'Cheapest in stock',
  'Compare electronics',
];

const AIShoppingAssistant = ({
  isOpen,
  onClose,
  initialPrompt = '',
  onPromptConsumed,
}) => {
  const [messages, setMessages] = useState([
    {
      sender: 'bot',
      text: 'Hello! I am SmartCart AI. Ask about products, prices, ratings, comparisons, or order stats.',
    },
  ]);

  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  const sendText = useCallback(
    async (rawText) => {
      const userMsg = (rawText || '').trim();
      if (!userMsg || loading) return;

      setMessages((prev) => [...prev, { sender: 'user', text: userMsg }]);
      setInput('');
      setLoading(true);

      try {
        const response = await api.post('/ai/chat', { message: userMsg });
        setMessages((prev) => [
          ...prev,
          { sender: 'bot', text: response.data.reply },
        ]);
      } catch {
        setMessages((prev) => [
          ...prev,
          { sender: 'bot', text: 'Unable to reach AI assistant right now.' },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [loading]
  );

  useEffect(() => {
    if (isOpen && initialPrompt) {
      sendText(initialPrompt);
      if (onPromptConsumed) {
        onPromptConsumed();
      }
    }
  }, [isOpen, initialPrompt, onPromptConsumed, sendText]);

  if (!isOpen) {
    return null;
  }

  return (
    <div
      style={{
        position: 'fixed',
        right: 0,
        top: 0,
        bottom: 0,
        width: '380px',
        backgroundColor: '#FFFFFF',
        boxShadow: '-4px 0 16px rgba(0,0,0,0.1)',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 1100,
      }}
    >
      {/* Assistant Header */}
      <div
        style={{
          padding: '16px',
          backgroundColor: '#0F172A',
          color: '#FFFFFF',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <Bot size={18} style={{ color: '#38BDF8' }} />
          <span style={{ fontWeight: 'bold' }}>SmartCart AI Assistant</span>
        </div>

        <button
          type="button"
          onClick={onClose}
          style={{
            background: 'none',
            border: 'none',
            color: '#FFFFFF',
            cursor: 'pointer',
          }}
        >
          <X size={18} />
        </button>
      </div>

      {/* Quick Prompts */}
      <div
        style={{
          padding: '10px 14px',
          borderBottom: '1px solid #E2E8F0',
          display: 'flex',
          flexWrap: 'wrap',
          gap: '6px',
          backgroundColor: '#F8FAFC',
        }}
      >
        {QUICK_PROMPTS.map((qp) => (
          <button
            key={qp}
            type="button"
            disabled={loading}
            onClick={() => sendText(qp)}
            style={{
              fontSize: '11px',
              padding: '4px 10px',
              borderRadius: '999px',
              border: '1px solid #CBD5E1',
              backgroundColor: '#FFFFFF',
              color: '#334155',
              cursor: 'pointer',
            }}
          >
            {qp}
          </button>
        ))}
      </div>

      {/* Chat Messages */}
      <div
        style={{
          flex: 1,
          padding: '16px',
          overflowY: 'auto',
          display: 'flex',
          flexDirection: 'column',
          gap: '12px',
        }}
      >
        {messages.map((m, idx) => (
          <div
            key={idx}
            style={{
              alignSelf: m.sender === 'user' ? 'flex-end' : 'flex-start',
              maxWidth: '85%',
            }}
          >
            <div
              style={{
                backgroundColor: m.sender === 'user' ? '#38BDF8' : '#F1F5F9',
                color: m.sender === 'user' ? '#0F172A' : '#334155',
                padding: '10px 14px',
                borderRadius: '12px',
                fontSize: '12px',
                whiteSpace: 'pre-line',
              }}
            >
              {m.text}
            </div>
          </div>
        ))}

        {loading && (
          <div style={{ fontSize: '11px', color: '#94A3B8' }}>
            AI is formulating a response...
          </div>
        )}
      </div>

      {/* Message Input */}
      <div
        style={{
          padding: '16px',
          borderTop: '1px solid #E2E8F0',
          display: 'flex',
          gap: '8px',
        }}
      >
        <input
          type="text"
          placeholder="Ask anything..."
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && sendText(input)}
          style={{
            flex: 1,
            padding: '8px 12px',
            borderRadius: '6px',
            border: '1px solid #CBD5E1',
            fontSize: '12px',
          }}
        />

        <button
          type="button"
          onClick={() => sendText(input)}
          disabled={loading || !input.trim()}
          style={{
            backgroundColor: '#0F172A',
            color: '#FFFFFF',
            border: 'none',
            padding: '8px 12px',
            borderRadius: '6px',
            cursor: 'pointer',
          }}
        >
          <Send size={14} />
        </button>
      </div>
    </div>
  );
};

export default AIShoppingAssistant;