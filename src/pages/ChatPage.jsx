import React, { useState, useEffect, useRef, useCallback, useMemo } from "react";
import Sidebar from "../components/Sidebar";
import { postQuery } from "../api";
import { Chart as ChartJS, Title, Tooltip, Legend, BarElement, CategoryScale, LinearScale, ArcElement, PointElement, LineElement } from "chart.js";
import { Bar, Pie, Scatter, Line, Doughnut } from "react-chartjs-2";
import mermaid from "mermaid";
import ReactMarkdown from 'react-markdown';

// Register all Chart.js components we'll need
ChartJS.register(Title, Tooltip, Legend, BarElement, CategoryScale, LinearScale, ArcElement, PointElement, LineElement);

export default function Chat({ state }) {
  const dataset = state?.dataset || "Zomato";
  
  // Initialize messages with history or default
  const [messages, setMessages] = useState(() => {
    const historyKey = `chat_history_${dataset}`;
    const savedHistory = localStorage.getItem(historyKey);
    
    if (savedHistory) {
      try {
        const parsedHistory = JSON.parse(savedHistory);
        // Add welcome message if history is empty
        return parsedHistory.length > 0 
          ? parsedHistory 
          : [{ id: 1, role: "assistant", type: "text", content: `You're chatting with CFOx.ai. Dataset: ${dataset}.` }];
      } catch (e) {
        console.error("Failed to parse chat history:", e);
      }
    }
    
    return [{ id: 1, role: "assistant", type: "text", content: `You're chatting with CFOx.ai. Dataset: ${dataset}.` }];
  });
  
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const containerRef = useRef(null);

  // Save messages to localStorage whenever they change
  useEffect(() => {
    const historyKey = `chat_history_${dataset}`;
    try {
      localStorage.setItem(historyKey, JSON.stringify(messages));
    } catch (e) {
      console.error("Failed to save chat history:", e);
    }
  }, [messages, dataset]);

  // Auto-scroll effect
  useEffect(() => {
    if (containerRef.current) {
      containerRef.current.scrollTop = containerRef.current.scrollHeight;
    }
  }, [messages, loading]);

  // Initialize mermaid once
  useEffect(() => {
    try {
      mermaid.initialize({ 
        startOnLoad: false, 
        theme: "dark",
        securityLevel: 'loose'
      });
    } catch (e) {
      console.error("Mermaid init failed:", e);
    }
  }, []);

  // Memoized chart config parser to prevent re-creation
  // Memoized chart config parser to prevent re-creation
    const parseChartConfig = useCallback((chartString) => {
  try {
    console.log("Parsing chart string:", chartString);
    
    // First, extract content between [CHART_START] and [CHART_END] markers
    const startMarker = '[CHART_START]';
    const endMarker = '[CHART_END]';
    
    let cleaned = chartString;
    
    const startIndex = chartString.indexOf(startMarker);
    const endIndex = chartString.indexOf(endMarker);
    
    if (startIndex !== -1 && endIndex !== -1) {
      // Extract only the content between the markers
      cleaned = chartString.substring(startIndex + startMarker.length, endIndex).trim();
      console.log("Extracted content between CHART markers:", cleaned);
    } else {
      // Fallback: remove markers if they exist
      cleaned = chartString
        .replace(/\[CHART_START\]/g, "")
        .replace(/\[CHART_END\]/g, "")
        .trim();
    }
    
    // Method 1: Try to extract the config object directly using regex
    const configMatch = cleaned.match(/const\s+config\s*=\s*({[\s\S]*?});?\s*$/);
    if (configMatch) {
      const configObjectString = configMatch[1];
      console.log("Extracted config object:", configObjectString);
      
      // Use Function constructor to safely evaluate the object
      const config = new Function(`return ${configObjectString}`)();
      console.log("Parsed config:", config);
      return config;
    }

    // Method 2: Try to execute the entire string and extract config
    const wrappedCode = `
      ${cleaned}
      return config;
    `;
    
    const config = new Function(wrappedCode)();
    console.log("Config from wrapped execution:", config);
    return config;

  } catch (error) {
    console.error("Chart config parsing failed:", error);
    
    // Method 3: Fallback - try JSON parsing if it's a plain object
    try {
      return JSON.parse(chartString);
    } catch (jsonError) {
      console.error("JSON parsing also failed:", jsonError);
      return null;
    }
  }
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
      const data = await postQuery(userMsg.content, dataset);
      console.log("Backend response:", data);

      if (data.response && Array.isArray(data.response)) {
        let newMsgs = [];
        
        for (const block of data.response) {
          if (block.message) {
            newMsgs.push({ 
              id: Date.now() + Math.random(), 
              role: "assistant", 
              type: "text", 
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
          
          if (block.chart) {
            console.log("Processing chart block:", block.chart);
            
            const chartConfig = parseChartConfig(block.chart);
            
            if (chartConfig) {
              newMsgs.push({
                id: Date.now() + Math.random(),
                role: "assistant",
                type: "chart",
                content: chartConfig,
                chartType: chartConfig.type || 'bar',
                timestamp: new Date().toISOString()
              });
            } else {
              // Show error message if chart parsing fails
              newMsgs.push({
                id: Date.now() + Math.random(),
                role: "assistant",
                type: "text",
                content: "⚠️ Failed to render chart. The chart configuration could not be parsed.",
                timestamp: new Date().toISOString()
              });
            }
          }
          
          if (block.mermaid) {
            newMsgs.push({
              id: Date.now() + Math.random(),
              role: "assistant",
              type: "mermaid",
              content: block.mermaid,
              timestamp: new Date().toISOString()
            });
          }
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
  }, [input, loading, dataset, parseChartConfig]);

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
    const historyKey = `chat_history_${dataset}`;
    localStorage.removeItem(historyKey);
    setMessages([{ id: 1, role: "assistant", type: "text", content: `You're chatting with CFOx.ai. Dataset: ${dataset}.` }]);
  }, [dataset]);

  // Export chat history function
  const exportHistory = useCallback(() => {
    const historyKey = `chat_history_${dataset}`;
    const history = localStorage.getItem(historyKey);
    if (history) {
      const blob = new Blob([history], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `chat_history_${dataset}_${new Date().toISOString().split('T')[0]}.json`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  }, [dataset]);

  // Memoized ChartRenderer to prevent unnecessary re-renders
  const ChartRenderer = React.memo(({ config, chartType }) => {
    console.log("Rendering chart with config:", config);
    console.log("Chart type:", chartType);

    if (!config || !config.data) {
      return <div className="text-red-400 p-4">Invalid chart configuration</div>;
    }

    const getChartComponent = () => {
      switch (chartType) {
        case 'pie':
          return <Pie data={config.data} options={config.options} />;
        case 'doughnut':
          return <Doughnut data={config.data} options={config.options} />;
        case 'line':
          return <Line data={config.data} options={config.options} />;
        case 'scatter':
          return <Scatter data={config.data} options={config.options} />;
        case 'bar':
        default:
          return <Bar data={config.data} options={config.options} />;
      }
    };

    const isBar = chartType === 'bar';
    const isPie = chartType === 'pie' || chartType === 'doughnut';
    
    return (
      <div className="bg-gray-800/70 p-4 rounded-lg">
        <div style={{ 
          width: '100%', 
          maxWidth: isBar ? 900 : (isPie ? 450 : 700), 
          height: isBar ? 450 : (isPie ? 450 : 400),
          position: 'relative',
          margin: '0 auto'
        }}>
          {getChartComponent()}
        </div>
      </div>
    );
  });

  // Memoized MermaidRenderer to prevent unnecessary re-renders
  const MermaidRenderer = React.memo(({ diagram }) => {
    const containerRef = useRef(null);
    const [html, setHtml] = useState('');

    const generateValidId = useCallback(() => {
      const timestamp = Date.now().toString();
      const randomStr = Math.random().toString(36).substring(2, 8);
      return `mermaid-${timestamp}-${randomStr}`;
    }, []);

    useEffect(() => {
      let isMounted = true;

      const renderDiagram = async () => {
        try {
          mermaid.initialize({
            startOnLoad: false,
            theme: 'dark',
            securityLevel: 'loose',
            deterministicIds: false,
          });

          const validId = generateValidId();
          let cleanedDiagram = diagram.trim()
            .replace(/\[MERMAID_START\]/g, '')
            .replace(/\[MERMAID_END\]/g, '')
            .trim();

          await mermaid.parse(cleanedDiagram, { suppressErrors: false });
          const result = await mermaid.render(validId, cleanedDiagram);

          if (isMounted) {
            setHtml(result.svg);
          }
        } catch (error) {
          console.error('Mermaid render error:', error);
          if (isMounted) {
            setHtml(`
              <div style="color: var(--text-muted); padding: 16px; border: 1px solid #444; border-radius: 4px;">
                <div style="margin-bottom: 8px; font-weight: bold;">Failed to render diagram</div>
                <div style="font-size: 12px; font-family: monospace; background: #1a1a1a; padding: 8px; border-radius: 4px; overflow-x: auto;">
                  ${error instanceof Error ? error.message : 'Unknown error'}
                </div>
              </div>
            `);
          }
        }
      };

      renderDiagram();

      return () => {
        isMounted = false;
      };
    }, [diagram, generateValidId]);

    useEffect(() => {
      const node = containerRef.current;
      if (!node || !html) return;

      const svg = node.querySelector('svg');
      if (!svg) return;

      svg.setAttribute('width', '100%');
      svg.setAttribute('height', '100%');
      svg.style.width = '100%';
      svg.style.height = '100%';
      svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
    }, [html]);

    return (
      <div
        ref={containerRef}
        style={{
          width: '100%',
          maxWidth: 1000,
          height: 520,
          overflow: 'auto',
          backgroundColor: 'var(--bg-secondary, #1a1a1a)',
          borderRadius: '8px',
          padding: '16px',
        }}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  });

  // Memoized renderMessage function to prevent re-creation
  const renderMessage = useCallback((m) => {
    if (m.type === "text") {
      return (
        <div
          key={m.id}
          className={`max-w-4xl ${m.role === "user" ? "ml-auto text-right" : ""}`}
        >
          <div
            className={`inline-block p-4 rounded-lg ${
              m.role === "user"
                ? "bg-indigo-600 text-white"
                : "bg-gray-800/60 text-gray-100 prose prose-invert prose-sm max-w-none"
            }`}
          >
            {m.role === "user" ? (
              m.content
            ) : (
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
            )}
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
        <div key={m.id} className="bg-gray-900/50 text-gray-300 p-3 rounded-md">
          <h4 className="font-semibold mb-1">Sources:</h4>

          {meta.dataset_used && (
            <div className="text-sm text-gray-400 mb-2">Dataset: {meta.dataset_used}</div>
          )}

          {pagesText ? (
            <div className="text-sm text-gray-400">Pages: {pagesText}</div>
          ) : (
            <div className="text-sm text-gray-400">No pages provided.</div>
          )}
        </div>
      );
    }

    if (m.type === "chart") {
      return (
        <ChartRenderer 
          key={m.id} 
          config={m.content} 
          chartType={m.chartType || 'bar'}
        />
      );
    }

    if (m.type === "mermaid") {
      return <MermaidRenderer key={m.id} diagram={m.content} />;
    }

    return null;
  }, []);

  // Memoized messages list to prevent re-rendering when input changes
  const messagesList = useMemo(() => {
    return messages.map((m) => renderMessage(m));
  }, [messages, renderMessage]);

  return (
    <div className="h-screen flex animate-fade-in">
      <Sidebar dataset={dataset} />
      <main className="flex-1 flex flex-col">
        {/* Header with history controls */}
        <div className="flex justify-between items-center p-4 border-b border-gray-700">
          <div>
            <h3 className="text-lg font-medium text-gray-100">Chat with CFOx.ai</h3>
            <p className="text-sm text-gray-400">Dataset: {dataset} • {messages.length - 1} messages in history</p>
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
        </div>

        {/* Input */}
        <div className="p-4 border-t border-gray-700 bg-gray-900/60">
          <div className="flex gap-3">
            <textarea
              value={input}
              onChange={handleInputChange}
              disabled={loading}
              onKeyDown={handleKeyDown}
              placeholder={loading ? "Waiting for response..." : "Ask something..."}
              className="flex-1 min-h-[56px] max-h-44 p-3 rounded-md bg-gray-800 border border-gray-700 resize-none text-gray-100"
            />
            <button
              onClick={send}
              disabled={loading || !input.trim()}
              className="px-4 py-2 rounded-md bg-violet-600 text-white hover:opacity-95 disabled:opacity-50"
            >
              {loading ? "..." : "Send"}
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}