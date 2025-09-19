import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useLocation } from 'react-router-dom';
import ReactMarkdown from 'react-markdown';
import Sidebar from "../components/Sidebar";

export default function PredictionPage() {
  const { state } = useLocation();
  const dataset = state?.dataset || "Zomato";
  
  // Initialize messages with history or default
  const [messages, setMessages] = useState(() => {
    const historyKey = `prediction_history_${dataset}`;
    const savedHistory = localStorage.getItem(historyKey);
    
    if (savedHistory) {
      try {
        const parsedHistory = JSON.parse(savedHistory);
        // Add welcome message if history is empty
        return parsedHistory.length > 0 
          ? parsedHistory 
          : [{ id: 1, role: "assistant", type: "text", content: `Welcome to CFOx.ai Predictions! I can help you with forecasts and projections for ${dataset}. Ask me about revenue forecasts, user growth predictions, market trends, or any other predictive analytics.` }];
      } catch (e) {
        console.error("Failed to parse prediction history:", e);
      }
    }
    
    return [{ id: 1, role: "assistant", type: "text", content: `Welcome to CFOx.ai Predictions! I can help you with forecasts and projections for ${dataset}. Ask me about revenue forecasts, user growth predictions, market trends, or any other predictive analytics.` }];
  });
  
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const containerRef = useRef(null);

  // Save messages to localStorage whenever they change
  useEffect(() => {
    const historyKey = `prediction_history_${dataset}`;
    try {
      localStorage.setItem(historyKey, JSON.stringify(messages));
    } catch (e) {
      console.error("Failed to save prediction history:", e);
    }
  }, [messages, dataset]);

  // Auto-scroll effect
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [messages, loading]);

  // API call function for decision maker endpoint
  const callDecisionMakerAPI = useCallback(async (query, dataset) => {
    const baseUrl = 'https://xzfqv11j-8000.inc1.devtunnels.ms';
    const url = `${baseUrl}/decision_maker`;
    
    console.log(`Posting to URL: ${url}`);
    console.log(`Query: ${query}`);
    console.log(`Dataset: ${dataset}`);
    
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: query,
        dataset_name: dataset
      })
    });
    
    console.log(`Response status: ${response.status}`);
    console.log(`Response ok: ${response.ok}`);
    
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }
    
    const data = await response.json();
    console.log("API Response data:", data);
    return data;
  }, []);

  // Memoized send function to prevent re-creation
  const send = useCallback(async () => {
    if (!input.trim() || loading) return;
    
    const userMsg = { 
      id: Date.now(), 
      role: "user", 
      type: "text", 
      content: input,
      timestamp: new Date().toISOString()
    };
    
    setMessages((m) => [...m, userMsg]);
    setInput("");
    setLoading(true);

    try {
      // Call the decision maker API with the user's query
      const data = await callDecisionMakerAPI(userMsg.content, dataset);
      console.log("Backend response:", data);

      if (data.response) {
        let newMsgs = [];
        
        // Handle different response formats
        if (Array.isArray(data.response)) {
          for (const block of data.response) {
            if (block.message) {
              newMsgs.push({ 
                id: Date.now() + Math.random(), 
                role: "assistant", 
                type: "markdown", 
                content: block.message,
                timestamp: new Date().toISOString()
              });
            }
            
            if (block.metadata) {
              newMsgs.push({
                id: Date.now() + Math.random(),
                role: "assistant",
                type: "metadata",
                content: block.metadata,
                timestamp: new Date().toISOString()
              });
            }
          }
        } else if (data.response.decision) {
          // Handle the case where response has decision (show only decision, not descriptive_answer)
          newMsgs.push({
            id: Date.now() + Math.random(),
            role: "assistant",
            type: "markdown",
            content: data.response.decision,
            timestamp: new Date().toISOString()
          });

          if (data.response.metadata) {
            newMsgs.push({
              id: Date.now() + Math.random(),
              role: "assistant",
              type: "metadata",
              content: data.response.metadata,
              timestamp: new Date().toISOString()
            });
          }
        } else if (typeof data.response === 'string') {
          // Handle simple string response
          newMsgs.push({
            id: Date.now() + Math.random(),
            role: "assistant",
            type: "markdown",
            content: data.response,
            timestamp: new Date().toISOString()
          });
        }
        
        setMessages((m) => [...m, ...newMsgs]);
      }
    } catch (err) {
      console.error("Send error:", err);
      setMessages((m) => [
        ...m,
        { 
          id: Date.now() + 2, 
          role: "assistant", 
          type: "text", 
          content: `Error: ${err.message}`,
          timestamp: new Date().toISOString()
        },
      ]);
    } finally {
      setLoading(false);
    }
  }, [input, loading, dataset, callDecisionMakerAPI]);

  // Handle input change with debouncing prevention
  const handleInputChange = useCallback((e) => {
    setInput(e.target.value);
  }, []);

  // Handle key down events
  const handleKeyDown = useCallback((e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }, [send]);

  // Clear chat history function
  const clearHistory = useCallback(() => {
    const historyKey = `prediction_history_${dataset}`;
    localStorage.removeItem(historyKey);
    setMessages([{ id: 1, role: "assistant", type: "text", content: `Welcome to CFOx.ai Predictions! I can help you with forecasts and projections for ${dataset}. Ask me about revenue forecasts, user growth predictions, market trends, or any other predictive analytics.` }]);
  }, [dataset]);

  // Export chat history function
  const exportHistory = useCallback(() => {
    const historyKey = `prediction_history_${dataset}`;
    const history = localStorage.getItem(historyKey);
    if (history) {
      const blob = new Blob([history], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `prediction_history_${dataset}_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  }, [dataset]);

  // Memoized renderMessage function to prevent re-creation
  const renderMessage = useCallback((m) => {
    if (m.type === "text") {
      return (
        <div
          key={m.id}
          className={`max-w-4xl ${m.role === "user" ? "ml-auto text-right" : ""}`}
        >
          <div
            className={`inline-block p-3 rounded-lg ${
              m.role === "user"
                ? "bg-indigo-600 text-white"
                : "bg-gray-800/60 text-gray-100"
            }`}
          >
            {m.content}
          </div>
        </div>
      );
    }

    if (m.type === "markdown") {
      return (
        <div key={m.id} className="max-w-4xl">
          <div className="bg-gray-800/60 text-gray-100 p-4 rounded-lg prose prose-invert prose-sm max-w-none">
            <ReactMarkdown
              components={{
                // Custom styling for markdown elements
                h1: ({ children }) => <h1 className="text-2xl font-bold text-white mb-4">{children}</h1>,
                h2: ({ children }) => <h2 className="text-xl font-semibold text-white mb-3">{children}</h2>,
                h3: ({ children }) => <h3 className="text-lg font-medium text-white mb-2">{children}</h3>,
                p: ({ children }) => <p className="text-gray-100 mb-3 leading-relaxed">{children}</p>,
                ul: ({ children }) => <ul className="list-disc list-inside text-gray-100 mb-3 space-y-1">{children}</ul>,
                ol: ({ children }) => <ol className="list-decimal list-inside text-gray-100 mb-3 space-y-1">{children}</ol>,
                li: ({ children }) => <li className="text-gray-100">{children}</li>,
                strong: ({ children }) => <strong className="text-white font-semibold">{children}</strong>,
                em: ({ children }) => <em className="text-gray-200 italic">{children}</em>,
                code: ({ children }) => <code className="bg-gray-700 text-gray-200 px-2 py-1 rounded text-sm">{children}</code>,
                pre: ({ children }) => <pre className="bg-gray-900 text-gray-200 p-3 rounded-lg overflow-x-auto text-sm">{children}</pre>,
                blockquote: ({ children }) => <blockquote className="border-l-4 border-indigo-500 pl-4 text-gray-200 italic my-4">{children}</blockquote>,
                a: ({ href, children }) => <a href={href} className="text-indigo-400 hover:text-indigo-300 underline" target="_blank" rel="noopener noreferrer">{children}</a>,
                table: ({ children }) => <table className="w-full border-collapse border border-gray-600 my-4">{children}</table>,
                th: ({ children }) => <th className="border border-gray-600 px-3 py-2 bg-gray-700 text-white font-semibold text-left">{children}</th>,
                td: ({ children }) => <td className="border border-gray-600 px-3 py-2 text-gray-100">{children}</td>,
              }}
            >
              {m.content}
            </ReactMarkdown>
          </div>
        </div>
      );
    }

    if (m.type === "metadata") {
      const meta = m.content || {};
      const docs = Array.isArray(meta.source_documents) ? meta.source_documents : [];

      // Collect all pages into a single array (handles number or array)
      const pages = docs.flatMap((doc) => {
        if (!doc || doc.pages == null) return [];
        return Array.isArray(doc.pages) ? doc.pages : [doc.pages];
      }).map((p) => String(p));

      const pagesText = pages.length ? pages.join(", ") : null;

      return (
        <div key={m.id} className="bg-gray-900/50 text-gray-300 p-3 rounded-md max-w-4xl">
          <h4 className="font-semibold mb-2 text-indigo-400">📊 Sources & Context:</h4>

          {meta.dataset_used && (
            <div className="text-sm text-gray-400 mb-2">
              <span className="font-medium">Dataset:</span> {meta.dataset_used}
            </div>
          )}

          {pagesText ? (
            <div className="text-sm text-gray-400">
              <span className="font-medium">Pages:</span> {pagesText}
            </div>
          ) : (
            <div className="text-sm text-gray-400">No specific pages referenced.</div>
          )}
        </div>
      );
    }

    return null;
  }, []);

  // Memoized messages list to prevent re-rendering when input changes
  const messagesList = useMemo(() => {
    return messages.map((m) => renderMessage(m));
  }, [messages, renderMessage]);

  // Suggestion prompts for predictions
  const suggestionPrompts = [
    "What are the revenue forecasts for the next quarter?",
    "Predict user growth trends for the coming year",
    "Analyze seasonal patterns in our data",
    "What factors might impact future performance?",
    "Show me predictive insights from operational expenses",
  ];

  const handleSuggestionClick = useCallback((prompt) => {
    setInput(prompt);
  }, []);

  return (
    <div className="h-screen flex animate-fade-in">
      <Sidebar dataset={dataset} />
      <main className="flex-1 flex flex-col">
        {/* Header with history controls */}
        <div className="flex justify-between items-center p-4 border-b border-gray-700">
          <div>
            <h3 className="text-lg font-medium text-gray-100">🔮 Predictions & Forecasts</h3>
            <p className="text-sm text-gray-400">Dataset: {dataset} • {messages.length - 1} predictions in history</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={exportHistory}
              className="px-3 py-1 text-xs bg-green-600 text-white rounded hover:bg-green-700 transition-colors"
            >
              Export History
            </button>
            <button
              onClick={clearHistory}
              className="px-3 py-1 text-xs bg-red-600 text-white rounded hover:bg-red-700 transition-colors"
            >
              Clear History
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-auto p-6 space-y-4" ref={containerRef}>
          {messagesList}
          
          {/* Show suggestions only when there's just the welcome message */}
          {messages.length === 1 && (
            <div className="max-w-4xl">
              <h4 className="text-gray-400 text-sm mb-3">💡 Try asking about:</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {suggestionPrompts.map((prompt, index) => (
                  <button
                    key={index}
                    onClick={() => handleSuggestionClick(prompt)}
                    className="text-left p-3 bg-gray-800/40 hover:bg-gray-700/50 border border-gray-700 rounded-lg text-gray-300 text-sm transition-colors"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}
          
          {/* Loading indicator */}
          {loading && (
            <div className="max-w-4xl">
              <div className="bg-gray-800/60 text-gray-100 p-4 rounded-lg">
                <div className="flex items-center space-x-2">
                  <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-indigo-500"></div>
                  <span className="text-gray-400">Generating predictions...</span>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Input */}
        <div className="p-4 border-t border-gray-700 bg-gray-900/60">
          <div className="flex gap-3">
            <textarea
              value={input}
              onChange={handleInputChange}
              disabled={loading}
              onKeyDown={handleKeyDown}
              placeholder={loading ? "Generating predictions..." : "Ask for predictions, forecasts, or trends analysis..."}
              className="flex-1 min-h-[56px] max-h-44 p-3 rounded-md bg-gray-800 border border-gray-700 resize-none text-gray-100 placeholder-gray-500"
            />
            <button
              onClick={send}
              disabled={loading || !input.trim()}
              className="px-4 py-2 rounded-md bg-violet-600 text-white hover:opacity-95 disabled:opacity-50 transition-opacity"
            >
              {loading ? "..." : "Predict"}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}