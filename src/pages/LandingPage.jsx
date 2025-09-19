import React from 'react'
import { useNavigate } from 'react-router-dom'
import { WavyBackground } from '../components/ui/wavy-background'

export default function LandingPage() {
  const navigate = useNavigate()

  return (
    <WavyBackground 
      className="max-w-3xl mx-auto"
      colors={["#4338ca", "#7c3aed", "#9333ea", "#c026d3", "#db2777"]}
      waveWidth={60}
      blur={8}
      speed="slow"
      waveOpacity={0.3}
      backgroundFill="#0f0f23"
    >
      <div className="space-y-8 text-center px-6">
        <h1 className="text-6xl sm:text-7xl md:text-8xl lg:text-9xl font-black tracking-tighter bg-gradient-to-r text-shadow-amber-50 text-white bg-clip-text text-transparent animate-slide-down font-inter">
          CFOx.ai
        </h1>
        <p className="text-xl md:text-2xl lg:text-3xl text-gray-200 font-light leading-relaxed max-w-2xl mx-auto font-inter">
          Your AI-powered CFO assistant for insights, predictions, and smart decision making.
        </p>
        <div className="pt-4">
          <button
            onClick={() => navigate('/choose')}
            className="px-10 py-4 text-lg md:text-xl font-semibold rounded-full bg-gradient-to-r from-indigo-600 via-purple-600 to-violet-600 text-white shadow-2xl hover:scale-105 hover:shadow-purple-500/25 transition-all duration-300 transform hover:rotate-1 font-medium"
          >
            Get Started
          </button>
        </div>
      </div>
    </WavyBackground>
  )
}
