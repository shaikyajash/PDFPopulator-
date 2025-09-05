import React, { useState, useRef } from 'react';
import './PdfUploader.css';

const PdfUploader = () => {
  const [file, setFile] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [htmlContent, setHtmlContent] = useState('');
  const [error, setError] = useState('');
  const iframeRef = useRef(null);

  const handleFileChange = (e) => {
    const selectedFile = e.target.files[0];
    if (selectedFile && selectedFile.type === 'application/pdf') {
      setFile(selectedFile);
      setError('');
    } else {
      setError('Please select a valid PDF file.');
      setFile(null);
    }
  };

  const handleConvert = async () => {
    if (!file) {
      setError('Please select a PDF file first.');
      return;
    }

    setIsLoading(true);
    setError('');

    const formData = new FormData();
    formData.append('pdf', file);

    try {
      const response = await fetch('http://localhost:5000/convert', {
        method: 'POST',
        body: formData,
      });

      if (!response.ok) {
        throw new Error('Conversion failed');
      }

      const result = await response.json();
      setHtmlContent(result.html);

      // Load the HTML content into the iframe after a short delay
      setTimeout(() => {
        const iframe = iframeRef.current;
        if (iframe) {
          const iframeDoc = iframe.contentDocument;
          iframeDoc.open();
          iframeDoc.write(result.html);
          iframeDoc.close();
        }
      }, 100);

    } catch (error) {
      console.error('Error:', error);
      setError('Failed to convert PDF. Please try again.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = async () => {
    const iframe = iframeRef.current;
    if (!iframe) return;

    try {
      setIsLoading(true);
      const iframeDoc = iframe.contentDocument;
      
      // Get the current HTML content with any edits made in the iframe
      const currentHtml = '<!DOCTYPE html>' + iframeDoc.documentElement.outerHTML;
      
      // Send to backend for processing
      const response = await fetch("http://localhost:5000/download-single", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          html: currentHtml,
          filename: "edited_document.html"
        }),
      });

      if (!response.ok) {
        throw new Error("Download failed");
      }

      // Create download
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "final_document.html";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);

    } catch (error) {
      console.error('Download error:', error);
      setError("Download failed. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="pdf-uploader">
      <div className="upload-section">
        <h2>PDF to HTML Converter</h2>
        
        <div className="file-input-container">
          <input
            type="file"
            accept=".pdf"
            onChange={handleFileChange}
            className="file-input"
            disabled={isLoading}
          />
          {file && (
            <p className="file-info">
              Selected: {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
            </p>
          )}
        </div>

        <div className="button-group">
          <button 
            onClick={handleConvert} 
            disabled={!file || isLoading}
            className="convert-btn"
          >
            {isLoading ? 'Converting...' : 'Convert to HTML'}
          </button>

          <button 
            onClick={handleDownload} 
            disabled={!htmlContent || isLoading}
            className="download-btn"
          >
            Download Edited HTML
          </button>
        </div>

        {error && <div className="error-message">{error}</div>}
      </div>

      {htmlContent && (
        <div className="preview-section">
          <h3>Editable Preview (Click on text to edit)</h3>
          <div className="iframe-container">
            <iframe
              ref={iframeRef}
              title="PDF Preview"
              className="preview-iframe"
              sandbox="allow-same-origin allow-scripts"
            />
          </div>
        </div>
      )}
    </div>
  );
};

export default PdfUploader;