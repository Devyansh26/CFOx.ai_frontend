import React from 'react'


export default function InfoCard({ title, children }) {
return (
<div className="p-6 bg-gray-800/60 rounded-xl border border-gray-700 shadow-md hover:shadow-lg hover:scale-[1.01] transition-all">
<h3 className="font-semibold text-lg mb-2">{title}</h3>
<div className="text-gray-300 text-sm">{children}</div>
</div>
)
}