"use client"

import type React from "react"
import { useState, useEffect, useRef } from "react"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Brain, Lightbulb, Camera, FileText, TrendingUp, Clock, Zap, X, Eye } from "lucide-react"

interface AIInsight {
  id: string
  type: "suggestion" | "reminder" | "insight" | "learning" | "analysis"
  title: string
  description: string
  timestamp: Date
  fileType?: "image" | "document"
  fileName?: string
}

interface AIFeaturesProps {
  selectedImage?: File
  isVisible: boolean
  onToggle: () => void
}

export default function AIFeaturesPanel({ isVisible, onToggle, selectedImage }: AIFeaturesProps) {
  const [insights, setInsights] = useState<AIInsight[]>([])
  const [isAnalyzing, setIsAnalyzing] = useState(false)
  const [uploadedFiles, setUploadedFiles] = useState<File[]>([])
  const imageInputRef = useRef<HTMLInputElement>(null)
  const documentInputRef = useRef<HTMLInputElement>(null)

  async function analyzeFile(file: File) {
    const image = file.type.startsWith("image/")
    const id = crypto.randomUUID()
    setIsAnalyzing(true)
    let description = ""
    try {
      if (file.size > 5 * 1024 * 1024) throw new Error("Select a file smaller than 5 MB.")
      if (image) {
        const bitmap = await createImageBitmap(file)
        description = bitmap.width + " × " + bitmap.height + " pixels, " + file.type + ", " + file.size + " bytes"
        bitmap.close()
      } else if (/\.pdf$/i.test(file.name)) {
        const form = new FormData()
        form.append("pdf", file)
        const response = await fetch("/api/extract-pdf-questions", { method: "POST", body: form })
        const data = await response.json()
        if (!response.ok) throw new Error(data.error)
        description = data.questions.length + " questions found. " + data.questions.slice(0, 3).join(" ")
      } else if (/\.(txt|md)$/i.test(file.name)) {
        const text = await file.text()
        const count = text.match(/\S+/g)?.length ?? 0
        description = count + " words, " + text.length + " characters. " + text.slice(0, 200)
      } else {
        throw new Error("Select an image, PDF, plain text or Markdown file.")
      }
      setUploadedFiles(prev => [...prev, file])
    } catch (error) {
      description = error instanceof Error ? error.message : "Unable to read this file."
    } finally {
      setInsights(prev => [{ id, type: "analysis", title: image ? "Image details" : "Document details",
        description, timestamp: new Date(), fileName: file.name, fileType: image ? "image" : "document" }, ...prev])
      setIsAnalyzing(false)
    }
  }

  useEffect(() => {
    if (selectedImage) void analyzeFile(selectedImage)
  }, [selectedImage])

  const handleUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (file) void analyzeFile(file)
  }

  const removeFile = (index: number) => {
    const name = uploadedFiles[index].name
    setUploadedFiles(prev => prev.filter(file => file.name !== name))
    setInsights(prev => prev.filter(item => item.fileName !== name))
  }

  const getInsightIcon = (type: string) => {
    switch (type) {
      case "suggestion":
        return <Lightbulb className="w-4 h-4" />
      case "reminder":
        return <Clock className="w-4 h-4" />
      case "insight":
        return <TrendingUp className="w-4 h-4" />
      case "learning":
        return <Brain className="w-4 h-4" />
      case "analysis":
        return <Eye className="w-4 h-4" />
      default:
        return <Zap className="w-4 h-4" />
    }
  }

  const getInsightColor = (type: string) => {
    switch (type) {
      case "suggestion":
        return "bg-blue-500/10 text-blue-600 border-blue-200"
      case "reminder":
        return "bg-orange-500/10 text-orange-600 border-orange-200"
      case "insight":
        return "bg-green-500/10 text-green-600 border-green-200"
      case "learning":
        return "bg-purple-500/10 text-purple-600 border-purple-200"
      case "analysis":
        return "bg-indigo-500/10 text-indigo-600 border-indigo-200"
      default:
        return "bg-gray-500/10 text-gray-600 border-gray-200"
    }
  }

  if (!isVisible) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop with shadow effect */}
      <div className="absolute inset-0 bg-black/50 backdrop-blur-sm" onClick={onToggle} />

      {/* Modal content */}
      <div className="relative w-full max-w-4xl max-h-[90vh] mx-4 overflow-hidden">
        <Card className="bg-white dark:bg-gray-900 border-green-200 dark:border-green-800 shadow-2xl">
          <CardHeader className="pb-3 border-b border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between">
              <CardTitle className="flex items-center gap-2 text-xl">
                <Brain className="w-6 h-6 text-green-600" />
                AI Features & Analysis
              </CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={onToggle}
                className="h-8 w-8 p-0 hover:bg-gray-100 dark:hover:bg-gray-800"
              >
                <X className="w-5 h-5" />
              </Button>
            </div>
          </CardHeader>

          <CardContent className="p-6 overflow-y-auto max-h-[calc(90vh-100px)]">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Column - Multi-modal AI Controls */}
              <div className="space-y-6">
                <div className="space-y-4">
                  <h3 className="font-semibold text-lg text-gray-800 dark:text-gray-200 flex items-center gap-2">
                    <Camera className="w-5 h-5 text-blue-600" />
                    File tools
                  </h3>

                  <div className="grid grid-cols-2 gap-3">
                    <Button
                      size="lg"
                      variant="outline"
                      onClick={() => imageInputRef.current?.click()}
                      disabled={isAnalyzing}
                      className="h-20 flex-col gap-2 bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-950 dark:to-indigo-950 border-blue-200 dark:border-blue-800 hover:from-blue-100 hover:to-indigo-100 dark:hover:from-blue-900 dark:hover:to-indigo-900"
                    >
                      <Camera className="w-6 h-6 text-blue-600" />
                      <span className="text-sm font-medium">{isAnalyzing ? "Analyzing..." : "Upload Image"}</span>
                    </Button>

                    <Button
                      size="lg"
                      variant="outline"
                      onClick={() => documentInputRef.current?.click()}
                      disabled={isAnalyzing}
                      className="h-20 flex-col gap-2 bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-950 dark:to-emerald-950 border-green-200 dark:border-green-800 hover:from-green-100 hover:to-emerald-100 dark:hover:from-green-900 dark:hover:to-emerald-900"
                    >
                      <FileText className="w-6 h-6 text-green-600" />
                      <span className="text-sm font-medium">Upload Document</span>
                    </Button>
                  </div>

                  <input
                    ref={imageInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleUpload}
                    className="hidden"
                  />
                  <input
                    ref={documentInputRef}
                    type="file"
                    accept=".pdf,.txt,.md"
                    onChange={handleUpload}
                    className="hidden"
                  />

                  {uploadedFiles.length > 0 && (
                    <div className="space-y-2">
                      <h4 className="font-medium text-sm text-gray-700 dark:text-gray-300">Uploaded Files:</h4>
                      <div className="space-y-2">
                        {uploadedFiles.map((file, index) => (
                          <div
                            key={index}
                            className="flex items-center justify-between p-3 bg-gray-50 dark:bg-gray-800 rounded-lg border"
                          >
                            <div className="flex items-center gap-3">
                              {file.type.startsWith("image/") ? (
                                <Camera className="w-4 h-4 text-blue-600" />
                              ) : (
                                <FileText className="w-4 h-4 text-green-600" />
                              )}
                              <span className="text-sm font-medium truncate flex-1">{file.name}</span>
                              <Badge variant="secondary" className="text-xs">
                                {(file.size / 1024).toFixed(1)} KB
                              </Badge>
                            </div>
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={"Remove " + file.name} onClick={() => removeFile(index)}
                              className="h-8 w-8 p-0 ml-2"
                            >
                              <X className="w-4 h-4" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <p className="text-sm text-gray-400">Images show dimensions and format. Text files show a word count and preview. PDFs are sent to the app server for question extraction. Maximum file size is 5 MB.</p>
              </div>

              {/* Right Column - AI Insights */}
              <div className="space-y-4">
                <h3 className="font-semibold text-lg text-gray-800 dark:text-gray-200 flex items-center gap-2">
                  <TrendingUp className="w-5 h-5 text-green-600" />
                  File details
                </h3>

                <div className="space-y-3 max-h-96 overflow-y-auto pr-2">
                  {insights.map((insight) => (
                    <div
                      key={insight.id}
                      className="p-4 rounded-lg border bg-white dark:bg-gray-800 shadow-sm hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-start justify-between mb-3">
                        <div className="flex items-center gap-2">
                          <div className="p-1.5 rounded-full bg-gray-100 dark:bg-gray-700">
                            {getInsightIcon(insight.type)}
                          </div>
                          <div>
                            <span className="font-medium text-sm text-gray-900 dark:text-gray-100">
                              {insight.title}
                            </span>
                            {insight.fileName && (
                              <div className="flex items-center gap-1 mt-1">
                                <Badge variant="secondary" className="text-xs">
                                  {insight.fileType}
                                </Badge>
                                <span className="text-xs text-gray-500 dark:text-gray-400 truncate max-w-32">
                                  {insight.fileName}
                                </span>
                              </div>
                            )}
                          </div>
                        </div>

                      </div>
                      <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed mb-2">
                        {insight.description}
                      </p>
                      <div className="text-xs text-gray-400 dark:text-gray-500">
                        {insight.timestamp.toLocaleTimeString()}
                      </div>
                    </div>
                  ))}

                  {insights.length === 0 && (
                    <div className="text-center py-8 text-gray-500 dark:text-gray-400">
                      <Brain className="w-12 h-12 mx-auto mb-3 opacity-50" />
                      <p className="text-sm">
                        Select a file to view its details.
                      </p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
