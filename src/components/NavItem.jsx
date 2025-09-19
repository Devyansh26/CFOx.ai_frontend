import React from 'react'
import { NavLink } from 'react-router-dom'


export default function NavItem({ label, to }) {
return (
<NavLink
to={to}
className={({ isActive }) => `w-full block p-3 rounded-lg transition transform ${isActive ? 'bg-gray-800/70 shadow-md scale-[1.01]' : 'hover:bg-gray-800/30'}`}
>
<div className="font-medium">{label}</div>
</NavLink>
)
}