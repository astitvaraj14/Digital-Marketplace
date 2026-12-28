import React, { useEffect, useState, useCallback, useRef } from "react";
import { X, Send, Bot } from "lucide-react";
import api from "../api/axios";

const QUICK_PROMPTS = [
  "Top rated products",
  "Cheapest in stock",
  "Compare electronics",
];

const AIShoppingAssistant = ({
  isOpen,
  onClose,
  initialPrompt = "",
  onPromptConsumed,
}) => {
  const [messages, setMessages] = useState([
    {
      sender: "bot",
      text: "Hello! I am SmartCart AI. Ask about products, prices, ratings, comparisons, or order stats.",
    },
  ]);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef(null);

  const sendText = useCallback(
    async (rawText) => {
      const userMsg = (rawText || "").trim();
      if (!userMsg || loading) return;

      setMessages((prev) => [...prev, { sender: "user", text: userMsg }]);
      setInput("");
      setLoading(true);

      try {
        const response = await api.post("/ai/chat", { message: userMsg });
        setMessages((prev) => [
          ...prev,
          { sender: "bot", text: response.data.reply },
        ]);
      } catch {
        setMessages((prev) => [
          ...prev,
          { sender: "bot", text: "Unable to reach AI assistant right now." },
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

  useEffect(() => {
    if (endRef.current) {
      endRef.current.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, loading]);

  if (!isOpen) {
    return null;
  }

  return (
    <>
      {/* Mobile backdrop only */}
      <div
        onClick={onClose}
        className="fixed inset-0 z-30 bg-slate-900/40 backdrop-blur-[1px] lg:hidden"
      />

      <aside className="fixed bottom-0 right-0 top-[52px] z-30 flex w-full max-w-[380px] flex-col border-l border-slate-200 bg-white shadow-2xl lg:shadow-lg">
        {/* Assistant Header */}
        <div className="flex items-center justify-between bg-indigo-950 px-4 py-3 text-white">
          <div className="flex items-center gap-2">
            <Bot size={18} className="text-amber-400" />
            <span className="text-sm font-bold">SmartCart AI Assistant</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI Assistant"
            className="rounded-lg p-1 text-slate-300 hover:bg-white/10 hover:text-white"
          >
            <X size={18} />
          </button>
        </div>

        {/* Quick Prompts */}
        <div className="flex flex-wrap gap-1.5 border-b border-slate-200 bg-slate-50 px-3.5 py-2.5">
          {QUICK_PROMPTS.map((qp) => (
            <button
              key={qp}
              type="button"
              disabled={loading}
              onClick={() => sendText(qp)}
              className="rounded-full border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 transition hover:border-indigo-500 hover:text-indigo-700"
            >
              {qp}
            </button>
          ))}
        </div>

        {/* Chat Messages */}
        <div className="flex flex-1 flex-col gap-3 overflow-y-auto p-4">
          {messages.map((m, idx) => (
            <div
              key={idx}
              className={`max-w-[85%] ${
                m.sender === "user" ? "self-end" : "self-start"
              }`}
            >
              <div
                className={`whitespace-pre-line rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                  m.sender === "user"
                    ? "bg-indigo-600 font-medium text-white"
                    : "bg-slate-100 text-slate-800"
                }`}
              >
                {m.text}
              </div>
            </div>
          ))}

          {loading && (
            <div className="text-xs font-medium text-slate-400">
              AI is formulating a response...
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Message Input */}
        <div className="flex gap-2 border-t border-slate-200 bg-white p-3">
          <input
            type="text"
            placeholder="Ask anything..."
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && sendText(input)}
            className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-xs focus:border-indigo-600 focus:outline-none"
          />

          <button
            type="button"
            onClick={() => sendText(input)}
            disabled={loading || !input.trim()}
            aria-label="Send message"
            className="rounded-xl bg-indigo-600 px-3.5 py-2 text-white transition hover:bg-indigo-700 disabled:opacity-50"
          >
            <Send size={14} />
          </button>
        </div>
      </aside>
    </>
  );
};

export default AIShoppingAssistant;
