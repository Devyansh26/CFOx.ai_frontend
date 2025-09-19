import React from 'react'
import { useNavigate } from 'react-router-dom'
import NavItem from './NavItem'


export default function Sidebar({ dataset }) {
const navigate = useNavigate()


return (
<aside className="w-1/4 min-w-[240px] bg-gray-850 border-r border-gray-700 p-6 flex flex-col gap-6 animate-fade-in">
<div className="flex items-center justify-between">
<div>
<div className="text-lg font-semibold">CFOx.ai</div>
<div className="text-xs text-gray-400">Dataset: <span className="font-medium text-gray-200">{dataset}</span></div>
</div>
<button onClick={() => navigate('/choose')} className="text-sm text-gray-400 hover:text-gray-200">Change</button>
</div>


<nav className="flex-1 mt-4 space-y-2">
<NavItem label="Dashboard" to="/dashboard" />
<NavItem label="Analytics" to="/analytics" />

<NavItem label="Chat" to="/chat" />
<NavItem label="Decisions" to="/prediction" />
</nav>


{/* <div className="text-xs text-gray-500">Dark minimal UI • Tailwind • Smooth animations</div> */}
</aside>
)
}