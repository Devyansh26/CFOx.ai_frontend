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
    
    // Check if you have a base URL for your API
    const baseUrl = "http://127.0.0.1:5000";
    const url = `${baseUrl}/query`;
    
    console.log(`Posting to URL: ${url}`);
    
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
      // Get error details from response
      let errorMessage = `HTTP error! status: ${response.status}`;
      try {
        const errorData = await response.text();
        console.log('Error response body:', errorData);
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
    console.error('API Error Details:', {
      message: error.message,
      stack: error.stack,
      name: error.name
    });
    
    // Re-throw with more context
    if (error.name === 'TypeError' && error.message.includes('fetch')) {
      throw new Error(`Network error: Could not connect to API. Check if the server is running and the URL is correct. Original error: ${error.message}`);
    }
    
    throw error;
  }
};

export default function DashboardPage() {
  const { state } = useLocation();
  const dataset = state?.dataset || "zomato";
  
  const [dashboardData, setDashboardData] = useState({
    revenue_trend: null,
    yoy_growth: null,
    churn: null,
    sales_by_segment: null
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [debugInfo, setDebugInfo] = useState([]);

  // Define the queries for each chart
  const queries = {
    revenue_trend: "Show Zomato's revenue trend for FY 2023–2025 in a line chart.",
    yoy_growth: "Show YoY revenue growth for FY 2023–2025 in a bar chart.",
    churn: "Show customer churn rate for FY 2023–2025 in a line or pie chart.",
    sales_by_segment: "Show sales by business segment for FY 2023–2025 in a stacked bar chart."
  };

  // Function to parse chart configuration from backend response
  const parseChartConfig = (chartString) => {
    try {
      console.log("Parsing chart string:", chartString);
      
      // Extract the config object using regex
      const configMatch = chartString.match(/const\s+config\s*=\s*({[\s\S]*?});?\s*$/);
      if (configMatch) {
        const configObjectString = configMatch[1];
        const config = new Function(`return ${configObjectString}`)();
        console.log("Successfully parsed config:", config);
        return config;
      }

      // Fallback: try to execute the entire string
      const wrappedCode = `${chartString}\nreturn config;`;
      const config = new Function(wrappedCode)();
      console.log("Successfully parsed config (fallback):", config);
      return config;

    } catch (error) {
      console.error("Chart config parsing failed:", error);
      return null;
    }
  };

  // Function to extract summary from message
  const extractSummary = (message) => {
    if (!message) return "Chart data visualization";
    
    // Get first line or first sentence as summary
    const firstLine = message.split('\n')[0];
    const firstSentence = firstLine.split('.')[0];
    
    return firstSentence.length > 100 
      ? firstSentence.substring(0, 100) + "..." 
      : firstSentence + ".";
  };

  // Load data from localStorage or fetch from API
  useEffect(() => {
    const loadDashboardData = async () => {
      const cacheKey = `dashboard_${dataset}_v2`; // Added version to cache key
      const cached = localStorage.getItem(cacheKey);
      
      if (cached) {
        console.log("Loading from cache");
        try {
          const parsedCache = JSON.parse(cached);
          setDashboardData(parsedCache);
          return;
        } catch (cacheError) {
          console.error("Cache parsing failed, fetching fresh data:", cacheError);
          localStorage.removeItem(cacheKey); // Remove corrupted cache
        }
      }

      console.log("Fetching fresh data from API");
      setLoading(true);
      setError(null);
      setDebugInfo([]);

      try {
        const results = {};
        const debugMessages = [];
        
        // Fetch data for each query sequentially
        for (const [key, query] of Object.entries(queries)) {
          console.log(`\n=== Fetching ${key} ===`);
          debugMessages.push(`Starting ${key}: ${query}`);
          
          try {
            const response = await postQuery(query, dataset);
            debugMessages.push(`${key} API call successful`);
            
            if (response.response && Array.isArray(response.response)) {
              let chartConfig = null;
              let summary = "";
              
              console.log(`Processing ${response.response.length} blocks for ${key}`);
              
              // Process each block in the response
              for (const block of response.response) {
                if (block.message && !summary) {
                  summary = extractSummary(block.message);
                  debugMessages.push(`${key} summary extracted: ${summary.substring(0, 50)}...`);
                }
                
                if (block.chart && !chartConfig) {
                  console.log(`Found chart block for ${key}:`, block.chart.substring(0, 100) + '...');
                  chartConfig = parseChartConfig(block.chart);
                  if (chartConfig) {
                    debugMessages.push(`${key} chart config parsed successfully`);
                  } else {
                    debugMessages.push(`${key} chart config parsing failed`);
                  }
                }
              }
              
              if (chartConfig) {
                results[key] = {
                  config: chartConfig,
                  summary: summary || "Chart visualization",
                  type: chartConfig.type || 'bar'
                };
                debugMessages.push(`${key} completed successfully`);
              } else {
                console.warn(`No valid chart config found for ${key}`);
                debugMessages.push(`${key} failed - no valid chart config`);
                results[key] = null;
              }
            } else {
              debugMessages.push(`${key} failed - invalid response format`);
              results[key] = null;
            }
            
            // Add delay between requests
            await new Promise(resolve => setTimeout(resolve, 1000));
            
          } catch (queryError) {
            console.error(`Error fetching ${key}:`, queryError);
            debugMessages.push(`${key} error: ${queryError.message}`);
            results[key] = null;
          }
        }
        
        setDebugInfo(debugMessages);
        
        // Save to localStorage and update state
        localStorage.setItem(cacheKey, JSON.stringify(results));
        setDashboardData(results);
        
        console.log("Final results:", results);
        
      } catch (err) {
        console.error("Dashboard data fetch error:", err);
        setError(err.message);
        setDebugInfo(prev => [...prev, `Global error: ${err.message}`]);
      } finally {
        setLoading(false);
      }
    };

    loadDashboardData();
  }, [dataset]);

  // Chart renderer component
  const ChartRenderer = ({ data, title }) => {
    if (!data || !data.config) {
      return (
        <div className="bg-gray-800/50 p-6 rounded-lg">
          <h3 className="text-lg font-semibold mb-4">{title}</h3>
          <div className="flex items-center justify-center h-64 text-gray-400">
            <div className="text-center">
              <div className="mb-2">❌ No chart data available</div>
              <div className="text-sm">Check console for debugging info</div>
            </div>
          </div>
        </div>
      );
    }

    const { config, summary, type } = data;
    
    const getChartComponent = () => {
      switch (type) {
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

  // Function to clear cache and refetch data
  const refreshData = () => {
    const cacheKey = `dashboard_${dataset}_v2`;
    localStorage.removeItem(cacheKey);
    setDashboardData({
      revenue_trend: null,
      yoy_growth: null,
      churn: null,
      sales_by_segment: null
    });
    setDebugInfo([]);
    setError(null);
    window.location.reload();
  };

  // Test API connection
  const testConnection = async () => {
    try {
      setDebugInfo(['Testing API connection...']);
      const response = await postQuery("test query", dataset);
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
              <h2 className="text-2xl font-semibold">Dashboard</h2>
              <p className="text-gray-300">Loading dashboard data for {dataset}...</p>
            </div>
          </div>
          
          <div className="bg-blue-900/50 border border-blue-500 text-blue-200 p-4 rounded-lg">
            <h4 className="font-semibold mb-2">Loading Progress:</h4>
            <div className="text-sm space-y-1">
              {debugInfo.map((info, index) => (
                <div key={index}>• {info}</div>
              ))}
            </div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <InfoCard title="Total Revenue">Loading...</InfoCard>
            <InfoCard title="Active Users">Loading...</InfoCard>
            <InfoCard title="Avg. Spend">Loading...</InfoCard>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {[1, 2, 3, 4].map(i => (
              <div key={i} className="bg-gray-800/50 p-6 rounded-lg animate-pulse">
                <div className="h-4 bg-gray-700 rounded mb-4"></div>
                <div className="h-64 bg-gray-700 rounded"></div>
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
            <h2 className="text-2xl font-semibold">Dashboard</h2>
            <p className="text-gray-300">
              KPIs and metrics for {dataset}.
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
            <h4 className="font-semibold mb-2">Error loading dashboard:</h4>
            <p>{error}</p>
          </div>
        )}

        {/* {debugInfo.length > 0 && (
          <div className="bg-gray-900/50 border border-gray-500 text-gray-200 p-4 rounded-lg">
            <h4 className="font-semibold mb-2">Debug Information:</h4>
            <div className="text-sm space-y-1 max-h-32 overflow-y-auto">
              {debugInfo.map((info, index) => (
                <div key={index}>• {info}</div>
              ))}
            </div>
          </div>
        )}
         */}
        {/* <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <InfoCard title="Total Revenue">$ 5,240,000</InfoCard>
          <InfoCard title="Active Users">27,430</InfoCard>
          <InfoCard title="Avg. Spend">$ 34.2</InfoCard>
        </div> */}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ChartRenderer 
            data={dashboardData.revenue_trend} 
            title="Revenue Trend (FY 2023-2025)"
          />
          <ChartRenderer 
            data={dashboardData.yoy_growth} 
            title="YoY Revenue Growth"
          />
          <ChartRenderer 
            data={dashboardData.churn} 
            title="Customer Churn Rate"
          />
          <ChartRenderer 
            data={dashboardData.sales_by_segment} 
            title="Sales by Business Segment"
          />
        </div>
      </main>
    </div>
  );
}
