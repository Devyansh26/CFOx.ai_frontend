import React, { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'

export default function DatasetChoice() {
  const navigate = useNavigate()
  const [uploadedDatasets, setUploadedDatasets] = useState([])

  // Load datasets from localStorage on component mount
  useEffect(() => {
    const loadStoredDatasets = () => {
      try {
        const stored = localStorage.getItem('uploadedDatasets')
        return stored ? JSON.parse(stored) : []
      } catch (err) {
        console.error('Error loading datasets:', err)
        return []
      }
    }
    setUploadedDatasets(loadStoredDatasets())
  }, [])

  // Remove dataset from localStorage
  const removeDataset = (id) => {
    const updated = uploadedDatasets.filter(dataset => dataset.id !== id)
    localStorage.setItem('uploadedDatasets', JSON.stringify(updated))
    setUploadedDatasets(updated)
  }

  // Clear all datasets
  const clearAllDatasets = () => {
    localStorage.removeItem('uploadedDatasets')
    setUploadedDatasets([])
  }

  return (
    <div className="flex items-center justify-center py-20 px-6 animate-fade-in">
      <div className="max-w-5xl w-full bg-gray-800/60 border border-gray-700 rounded-2xl p-10 shadow-xl backdrop-blur-md">
        <h2 className="text-3xl font-semibold mb-8 text-center">Choose Your Dataset</h2>
        
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {/* Zomato Demo Dataset */}
          <button
            onClick={() => navigate('/dashboard', { state: { dataset: 'zomato' } })}
            className="w-full rounded-xl p-6 bg-gradient-to-r from-indigo-600 to-violet-600 hover:scale-[1.02] transform transition-all duration-200 shadow-lg"
          >
            <div className="font-semibold text-lg">🍕 Zomato</div>
            <div className="text-sm text-gray-100/80 mt-2">Try with preloaded finance & sales data.</div>
            <div className="text-xs text-gray-200/60 mt-1">Sample Dataset</div>
          </button>

          {/* Uploaded Datasets */}
          {uploadedDatasets.map((dataset) => (
            <div key={dataset.id} className="relative group">
              <button
                onClick={() => navigate('/dashboard', { 
                  state: { dataset: dataset.name } 
                })}
                className="w-full rounded-xl p-6 bg-gradient-to-r from-green-600 to-emerald-600 hover:scale-[1.02] transform transition-all duration-200 shadow-lg"
              >
                <div className="font-semibold text-lg">📊 {dataset.name}</div>
                <div className="text-sm text-gray-100/80 mt-2">Your uploaded dataset</div>
                <div className="text-xs text-gray-200/60 mt-1">
                  Uploaded: {new Date(dataset.uploadedAt).toLocaleDateString()}
                </div>
              </button>
              
              {/* Remove dataset button */}
              <button
                onClick={(e) => {
                  e.stopPropagation()
                  removeDataset(dataset.id)
                }}
                className="absolute top-2 right-2 w-6 h-6 bg-red-500 hover:bg-red-600 text-white rounded-full text-xs font-bold opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center"
                title="Remove dataset"
              >
                ×
              </button>
            </div>
          ))}

          {/* Import More Data Button */}
          <button
            onClick={() => navigate('/import')}
            className="w-full rounded-xl p-6 border-2 border-dashed border-gray-600 hover:bg-gray-800/60 hover:border-gray-500 transform transition-all duration-200"
          >
            <div className="font-medium text-lg">📁 Import Data</div>
            <div className="text-sm text-gray-400 mt-2">Upload your own PDF </div>
            <div className="text-xs text-gray-500 mt-1">+ Add New Dataset</div>
          </button>
        </div>

        {/* Show dataset count and clear option */}
        {uploadedDatasets.length > 0 && (
          <div className="mt-8 text-center space-y-2">
            <p className="text-sm text-gray-400">
              {uploadedDatasets.length} uploaded dataset{uploadedDatasets.length !== 1 ? 's' : ''}
            </p>
            <button
              onClick={clearAllDatasets}
              className="text-sm text-red-400 hover:text-red-300 underline"
            >
              Clear all uploaded datasets
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
