import React from 'react'
import { Routes, Route } from 'react-router-dom'
import LandingPage from './pages/LandingPage'
import DatasetChoice from './pages/DatasetChoice'
import ImportPage from './pages/ImportPage'
import AnalyticsPage from './pages/AnalyticsPage'
import DashboardPage from './pages/DashboardPage'
import ChatPage from './pages/ChatPage'
import PredictionPage from './pages/PredictionPage'


export default function App() {
return (
<div className="min-h-screen bg-gray-900 text-gray-100">
<Routes>
<Route path="/" element={<LandingPage />} />
<Route path="/choose" element={<DatasetChoice />} />
<Route path="/import" element={<ImportPage />} />
<Route path="/analytics" element={<AnalyticsPage />} />
<Route path="/dashboard" element={<DashboardPage />} />
<Route path="/chat" element={<ChatPage />} />
<Route path="/prediction" element={<PredictionPage />} />
</Routes>
</div>
)
}