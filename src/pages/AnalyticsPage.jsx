import React, { useState, useEffect } from "react";
import { useLocation } from "react-router-dom";
import Sidebar from "../components/Sidebar";
import InfoCard from "../components/InfoCard";
import { Chart as ChartJS, Title, Tooltip, Legend, BarElement, CategoryScale, LinearScale, ArcElement, PointElement, LineElement } from "chart.js";
import { Bar, Pie, Line } from "react-chartjs-2";

// Register all Chart.js components
ChartJS.register(Title, Tooltip, Legend, BarElement, CategoryScale, LinearScale, ArcElement, PointElement, LineElement);

// API function with proper error handling
const postQuery = async (query, dataset) => {
  try {
    console.log(`Making API call with query: "${query}" for dataset: "${dataset}"`);
    
    const baseUrl = "http://127.0.0.1:5000";
    const url = `${baseUrl}/query`;
    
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
    
    if (!response.ok) {
      let errorMessage = `HTTP error! status: ${response.status}`;
      try {
        const errorData = await response.text();
        errorMessage += ` - ${errorData}`;
      } catch (e) {
        console.log('Could not parse error response');
      }
      throw new Error(errorMessage);
    }
    
    const responseData = await response.json();
    console.log('API Response:', responseData);
    return responseData;
    
  } catch (error) {
    console.error('API Error Details:', error);
    
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      throw new Error(`Network error: Could not connect to API. Check if the server is running and the URL is correct. Original error: ${error.message}`);
    }
    
    throw error;
  }
};

export default function AnalyticsPage() {
  const { state } = useLocation();
  const dataset = state?.dataset || "zomato";
  
  const [analyticsData, setAnalyticsData] = useState({
    risk_chart: null,
    financial_risks: null,
    operational_anomalies: null
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [debugInfo, setDebugInfo] = useState([]);

  // Define the queries for analytics
  const queries = {
    risk_chart: "Show Zomato's financial risk distribution and key risk factors in a pie chart for FY 2024-25.",
    financial_risks: "Analyze and list the top 5 financial risks and concerns for Zomato based on FY 2024-25 data. Provide detailed insights about liquidity, debt, profitability risks.",
    operational_anomalies: "Identify operational anomalies and unusual patterns in Zomato's business metrics for FY 2024-25. Include delivery performance, customer behavior, and market expansion anomalies."
  };

  // Function to parse chart configuration from backend response
  const parseChartConfig = (chartString) => {
    try {
      console.log("Parsing chart string:", chartString);
      
      const configMatch = chartString.match(/const\s+config\s*=\s*({[\s\S]*?});?\s*$/);
      if (configMatch) {
        const configObjectString = configMatch[1];
        const config = new Function(`return ${configObjectString}`)();
        console.log("Successfully parsed config:", config);
        return config;
      }

      const wrappedCode = `${chartString}\nreturn config;`;
      const config = new Function(wrappedCode)();
      console.log("Successfully parsed config (fallback):", config);
      return config;

    } catch (error) {
      console.error("Chart config parsing failed:", error);
      return null;
    }
  };

  // Function to extract and format text insights
  const extractInsights = (message) => {
    if (!message) return { summary: "No insights available", details: [] };
    
    // Split by bullet points, numbered lists, or line breaks
    const lines = message.split(/[\n\r]+/).filter(line => line.trim().length > 0);
    
    // First line as summary
    const summary = lines[0]?.replace(/^[-•*]\s*/, '').trim() || "Analysis insights";
    
    // Extract key points (lines that start with bullets, numbers, or dashes)
    const details = lines
      .slice(1) // Skip first line (summary)
      .filter(line => {
        const trimmed = line.trim();
        return /^([-•*]|\d+\.)\s/.test(trimmed) || trimmed.length > 20; // Bullet points or substantial content
      })
      .map(line => line.replace(/^([-•*]|\d+\.)\s*/, '').trim())
      .slice(0, 5); // Limit to 5 key points
    
    return {
      summary: summary.length > 80 ? summary.substring(0, 80) + "..." : summary,
      details: details.length > 0 ? details : [message.substring(0, 200) + "..."]
    };
  };

  // Load data from localStorage or fetch from API
  useEffect(() => {
    const loadAnalyticsData = async () => {
      const cacheKey = `analytics_${dataset}_v1`;
      const cached = localStorage.getItem(cacheKey);
      
      if (cached) {
        console.log("Loading analytics from cache");
        try {
          const parsedCache = JSON.parse(cached);
          setAnalyticsData(parsedCache);
          return;
        } catch (cacheError) {
          console.error("Cache parsing failed, fetching fresh data:", cacheError);
          localStorage.removeItem(cacheKey);
        }
      }

      console.log("Fetching fresh analytics data from API");
      setLoading(true);
      setError(null);
      setDebugInfo([]);

      try {
        const results = {};
        const debugMessages = [];
        
        // Fetch data for each query sequentially
        for (const [key, query] of Object.entries(queries)) {
          console.log(`\n=== Fetching ${key} ===`);
          debugMessages.push(`Starting ${key}`);
          setDebugInfo([...debugMessages]); // Update UI in real-time
          
          try {
            const response = await postQuery(query, dataset);
            debugMessages.push(`${key} API call successful`);
            
            if (response.response && Array.isArray(response.response)) {
              let chartConfig = null;
              let textContent = "";
              
              console.log(`Processing ${response.response.length} blocks for ${key}`);
              
              // Process each block in the response
              for (const block of response.response) {
                if (block.message) {
                  textContent += block.message + "\n";
                }
                
                if (block.chart && !chartConfig && key === 'risk_chart') {
                  console.log(`Found chart block for ${key}`);
                  chartConfig = parseChartConfig(block.chart);
                  if (chartConfig) {
                    debugMessages.push(`${key} chart config parsed successfully`);
                  }
                }
              }
              
              // Handle chart data (only for risk_chart)
              if (key === 'risk_chart' && chartConfig) {
                results[key] = {
                  type: 'chart',
                  config: chartConfig,
                  chartType: chartConfig.type || 'pie',
                  summary: extractInsights(textContent).summary
                };
                debugMessages.push(`${key} completed with chart`);
              }
              // Handle text data (for financial_risks and operational_anomalies)
              else if (key !== 'risk_chart' && textContent) {
                const insights = extractInsights(textContent);
                results[key] = {
                  type: 'text',
                  summary: insights.summary,
                  details: insights.details,
                  fullText: textContent.trim()
                };
                debugMessages.push(`${key} completed with ${insights.details.length} insights`);
              }
              else {
                debugMessages.push(`${key} failed - no valid data found`);
                results[key] = null;
              }
            } else {
              debugMessages.push(`${key} failed - invalid response format`);
              results[key] = null;
            }
            
            // Update debug info in real-time
            setDebugInfo([...debugMessages]);
            
            // Add delay between requests
            await new Promise(resolve => setTimeout(resolve, 1000));
            
          } catch (queryError) {
            console.error(`Error fetching ${key}:`, queryError);
            debugMessages.push(`${key} error: ${queryError.message}`);
            results[key] = null;
            setDebugInfo([...debugMessages]);
          }
        }
        
        // Save to localStorage and update state
        localStorage.setItem(cacheKey, JSON.stringify(results));
        setAnalyticsData(results);
        
        console.log("Final analytics results:", results);
        
      } catch (err) {
        console.error("Analytics data fetch error:", err);
        setError(err.message);
        setDebugInfo(prev => [...prev, `Global error: ${err.message}`]);
      } finally {
        setLoading(false);
      }
    };

    loadAnalyticsData();
  }, [dataset]);

  // Chart renderer component
  const ChartRenderer = ({ data, title }) => {
    if (!data || data.type !== 'chart' || !data.config) {
      return (
        <div className="bg-gray-800/50 p-6 rounded-lg">
          <h3 className="text-lg font-semibold mb-4">{title}</h3>
          <div className="flex items-center justify-center h-64 text-gray-400">
            <div className="text-center">
              <div className="mb-2">📊 No chart data available</div>
              <div className="text-sm">Check console for debugging info</div>
            </div>
          </div>
        </div>
      );
    }

    const { config, summary, chartType } = data;
    
    const getChartComponent = () => {
      switch (chartType) {
        case 'pie':
        case 'doughnut':
          return <Pie data={config.data} options={{...config.options, maintainAspectRatio: false}} />;
        case 'line':
          return <Line data={config.data} options={{...config.options, maintainAspectRatio: false}} />;
        case 'bar':
        default:
          return <Bar data={config.data} options={{...config.options, maintainAspectRatio: false}} />;
      }
    };

    return (
      <div className="bg-gray-800/50 p-6 rounded-lg">
        <h3 className="text-lg font-semibold mb-2">{title}</h3>
        <p className="text-sm text-gray-400 mb-4">{summary}</p>
        <div style={{ height: '300px', position: 'relative' }}>
          {getChartComponent()}
        </div>
      </div>
    );
  };

  // Text insights renderer component
  const InsightsRenderer = ({ data, title, icon }) => {
    if (!data || data.type !== 'text') {
      return (
        <div className="bg-gray-800/50 p-6 rounded-lg">
          <h3 className="text-lg font-semibold mb-4 flex items-center gap-2">
            {icon} {title}
          </h3>
          <div className="text-gray-400 text-center py-8">
            <div className="mb-2">📝 No insights available</div>
            <div className="text-sm">Check console for debugging info</div>
          </div>
        </div>
      );
    }

    const { summary, details } = data;

    return (
      <div className="bg-gray-800/50 p-6 rounded-lg">
        <h3 className="text-lg font-semibold mb-3 flex items-center gap-2">
          {icon} {title}
        </h3>
        
        <div className="bg-gray-700/50 p-4 rounded-md mb-4">
          <h4 className="text-sm font-medium text-gray-300 mb-2">Key Insight:</h4>
          <p className="text-gray-100">{summary}</p>
        </div>

        <div className="space-y-3">
          <h4 className="text-sm font-medium text-gray-300">Detailed Analysis:</h4>
          <div className="space-y-2">
            {details.map((detail, index) => (
              <div key={index} className="flex items-start gap-3 p-3 bg-gray-700/30 rounded-md">
                <div className="flex-shrink-0 w-6 h-6 bg-blue-600 rounded-full flex items-center justify-center text-xs font-bold mt-0.5">
                  {index + 1}
                </div>
                <p className="text-gray-200 text-sm leading-relaxed">{detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  };

  // Function to clear cache and refetch data
  const refreshData = () => {
    const cacheKey = `analytics_${dataset}_v1`;
    localStorage.removeItem(cacheKey);
    setAnalyticsData({
      risk_chart: null,
      financial_risks: null,
      operational_anomalies: null
    });
    setDebugInfo([]);
    setError(null);
    window.location.reload();
  };

  // Test API connection
  const testConnection = async () => {
    try {
      setDebugInfo(['Testing API connection...']);
      const response = await postQuery("test analytics query", dataset);
      setDebugInfo(prev => [...prev, 'API connection successful!', JSON.stringify(response, null, 2)]);
    } catch (err) {
      setDebugInfo(prev => [...prev, `API connection failed: ${err.message}`]);
    }
  };

  if (loading) {
    return (
      <div className="h-screen flex animate-fade-in">
        <Sidebar dataset={dataset} />
        <main className="flex-1 p-6 space-y-6 overflow-auto">
          <div className="flex justify-between items-center">
            <div>
              <h2 className="text-2xl font-semibold">Risk & Anomalies</h2>
              <p className="text-gray-300">Loading risk analysis for {dataset}...</p>
            </div>
          </div>
          
          <div className="bg-blue-900/50 border border-blue-500 text-blue-200 p-4 rounded-lg">
            <h4 className="font-semibold mb-2">Loading Progress:</h4>
            <div className="text-sm space-y-1 max-h-32 overflow-y-auto">
              {debugInfo.map((info, index) => (
                <div key={index}>• {info}</div>
              ))}
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <InfoCard title="Risk Assessment">Loading...</InfoCard>
            <InfoCard title="Anomaly Detection">Loading...</InfoCard>
            <InfoCard title="Risk Score">Loading...</InfoCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {[1, 2, 3].map(i => (
              <div key={i} className="bg-gray-800/50 p-6 rounded-lg animate-pulse">
                <div className="h-4 bg-gray-700 rounded mb-4"></div>
                <div className="h-48 bg-gray-700 rounded"></div>
              </div>
            ))}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="h-screen flex animate-fade-in">
      <Sidebar dataset={dataset} />
      <main className="flex-1 p-6 space-y-6 overflow-auto">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-semibold">Risk & Anomalies</h2>
            <p className="text-gray-300">
              Risk analysis and anomaly detection for {dataset}. Data cached locally for faster loading.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={testConnection}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition-colors"
            >
              Test API
            </button>
            <button
              onClick={refreshData}
              className="px-4 py-2 bg-violet-600 text-white rounded-lg hover:bg-violet-700 transition-colors"
            >
              Refresh Data
            </button>
          </div>
        </div>

        {error && (
          <div className="bg-red-900/50 border border-red-500 text-red-200 p-4 rounded-lg">
            <h4 className="font-semibold mb-2">Error loading analytics:</h4>
            <p>{error}</p>
          </div>
        )}

        {/* {debugInfo.length > 0 && !loading && (
          <div className="bg-gray-900/50 border border-gray-500 text-gray-200 p-4 rounded-lg">
            <h4 className="font-semibold mb-2">Debug Information:</h4>
            <div className="text-sm space-y-1 max-h-32 overflow-y-auto">
              {debugInfo.map((info, index) => (
                <div key={index}>• {info}</div>
              ))}
            </div>
          </div>
        )}
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <InfoCard title="Risk Assessment">
            {analyticsData.financial_risks ? "✅ Completed" : "⚠️ Pending"}
          </InfoCard>
          <InfoCard title="Anomaly Detection">
            {analyticsData.operational_anomalies ? "✅ Completed" : "⚠️ Pending"}
          </InfoCard>
          <InfoCard title="Risk Visualization">
            {analyticsData.risk_chart ? "📊 Chart Ready" : "⚠️ Pending"}
          </InfoCard>
        </div> */}

        {/* Layout: chart full-width, insights below in 2 columns */}
        <div className="space-y-6">
          {/* Chart full width */}
          <div className="w-full">
            <ChartRenderer 
              data={analyticsData.risk_chart} 
              title="Risk Distribution Analysis"
            />
          </div>

          {/* Insights in two columns on md+ (stacked on small screens) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <InsightsRenderer 
              data={analyticsData.financial_risks} 
              title="Financial Risks" 
              icon="💰"
            />
            <InsightsRenderer 
              data={analyticsData.operational_anomalies} 
              title="Operational Anomalies" 
              icon="⚠️"
            />
          </div>
        </div>
      </main>
    </div>
  );
}
