import React, { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

export default function ImportPage() {
  const fileRef = useRef(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(false)
  const navigate = useNavigate()

  // Function to save dataset to localStorage
  const saveDatasetToStorage = (filename) => {
    try {
      const existingDatasets = JSON.parse(localStorage.getItem('uploadedDatasets') || '[]')
      const newDataset = {
        id: Date.now(),
        name: filename,
        uploadedAt: new Date().toISOString()
      }
      const updatedDatasets = [...existingDatasets, newDataset]
      localStorage.setItem('uploadedDatasets', JSON.stringify(updatedDatasets))
    } catch (err) {
      console.error('Error saving to localStorage:', err)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const file = fileRef.current.files[0]
    if (!file) return setError('Please select a file')
    
    setError(null)
    setLoading(true)
    setSuccess(false)

    try {
      const formData = new FormData()
      formData.append('file', file)
      
      const BASE_URL = 'https://xzfqv11j-8000.inc1.devtunnels.ms' 

      const response = await fetch(`${BASE_URL}/dataset`, { 
        method: 'POST', 
        body: formData  
      })
      
      console.log('Response status:', response.status)
      console.log('Response ok:', response.ok)
      
      if (!response.ok) {
        const errorText = await response.text()
        console.log('Error response:', errorText)
        throw new Error(`Upload failed: ${response.status} - ${response.statusText}`)
      }
      
      const result = await response.json()
      console.log('API Response:', result)
      
      // More flexible success condition - check for various success indicators
      const isSuccess = result.message === "ingested succesfully" || 
                       result.message === "ingested successfully" ||
                       result.status === "success" ||
                       response.status === 200

      if (isSuccess) {
        // Extract dataset name - try different possible fields
        const datasetName = result.dataset || result.filename || result.name || file.name
        
        // Save dataset to localStorage
        saveDatasetToStorage(datasetName)
        setSuccess(true)
        
        console.log('Upload successful, dataset saved:', datasetName)
        
        // Redirect to dataset choice page after 2 seconds
        setTimeout(() => {
          navigate('/choose')
        }, 2000)
      } else {
        console.log('Upload conditions not met:', result)
        throw new Error(`Upload failed - Response: ${JSON.stringify(result)}`)
      }
    } catch (err) {
      console.error('Upload error:', err)
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="max-w-3xl mx-auto p-6 animate-fade-in">
      <button 
        onClick={() => navigate('/choose')} 
        className="text-sm text-gray-400 hover:text-gray-200 mb-4 flex items-center gap-1"
      >
        ← Back
      </button>
      
      <div className="bg-gray-800/60 border border-gray-700 rounded-xl p-8">
        <h2 className="text-2xl font-semibold mb-6 text-center">Import Dataset</h2>
        
        {success ? (
          <div className="text-center space-y-4">
            <div className="text-green-400 text-xl">✅ Dataset Uploaded Successfully!</div>
            <div className="text-gray-300">File ingested and saved to your datasets.</div>
            <div className="text-sm text-gray-400">Redirecting to dataset selection...</div>
            <div className="w-full bg-gray-700 rounded-full h-2">
              <div className="bg-green-500 h-2 rounded-full animate-pulse w-full"></div>
            </div>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="border-2 border-dashed border-gray-600 rounded-lg p-8 text-center hover:border-gray-500 transition-colors">
              <input 
                ref={fileRef} 
                type="file" 
                accept=".csv,.pdf,.json" 
                className="w-full text-sm text-gray-200 file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-violet-600 file:text-white hover:file:bg-violet-700"
              />
              <p className="mt-2 text-sm text-gray-400">
                Upload PDF
              </p>
            </div>
            
            {error && (
              <div className="bg-red-900/30 border border-red-500 text-red-400 px-4 py-3 rounded-lg">
                ❌ {error}
              </div>
            )}
            
            <button 
              type="submit"
              disabled={loading} 
              className="w-full rounded-lg px-6 py-3 bg-gradient-to-r from-indigo-600 to-violet-600 text-white font-semibold hover:opacity-95 disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200"
            >
              {loading ? (
                <div className="flex items-center justify-center gap-2">
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                  Uploading & Processing Dataset...
                </div>
              ) : (
                'Upload Dataset'
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
