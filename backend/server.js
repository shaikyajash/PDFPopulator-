const express = require('express');
const multer = require('multer');
const { spawn } = require('child_process');
const cors = require('cors');
const path = require('path');
const fs = require('fs');

const app = express();
const PORT = 5000;

// Configure CORS to allow requests from the frontend
app.use(cors({
  origin: 'http://localhost:5173', // Vite's default port
  methods: ['GET', 'POST'],
  credentials: true
}));

// Configure multer for file uploads
const upload = multer({ dest: 'uploads/' });

app.use(express.json({ limit: '50mb' }));

// PDF to HTML conversion endpoint
app.post('/convert', upload.single('pdf'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: 'No PDF file uploaded' });
  }

  const pdfPath = req.file.path;
  console.log(`Converting PDF: ${pdfPath}`);

  // Call Python script to convert PDF to HTML
  const python = spawn("python", ["pdf_to_html.py", pdfPath]);
  let htmlData = "";

  python.stdout.on("data", (data) => {
    htmlData += data.toString();
  });

  python.stderr.on("data", (data) => {
    console.error("Python error:", data.toString());
  });

  python.on("close", (code) => {
    // Clean up uploaded file
    fs.unlink(pdfPath, (err) => {
      if (err) console.error("Error deleting file:", err);
    });

    if (code !== 0) {
      return res.status(500).json({ error: "Conversion failed" });
    }
    
    res.json({ html: htmlData });
  });
});

// Download edited HTML endpoint
app.post("/download-single", express.json({ limit: '50mb' }), (req, res) => {
  try {
    const { html, filename } = req.body;
    
    if (!html) {
      return res.status(400).json({ error: "HTML content is required" });
    }

    // Add script to create clean, non-editable version with edited text visible
    const script = `
    <script>
    document.addEventListener('DOMContentLoaded', function() {
      const overlays = document.querySelectorAll('.text-overlay');
      overlays.forEach(overlay => {
        const text = overlay.textContent.trim();
        if (text) {
          // Make the overlay visible with white background to cover original text
          overlay.style.color = overlay.getAttribute('data-original-color') || '#000';
          overlay.style.background = 'white';
          overlay.style.border = 'none';
          overlay.style.cursor = 'default';
          overlay.style.outline = 'none';
          overlay.style.boxShadow = 'none';
          overlay.removeAttribute('contenteditable');
          overlay.style.pointerEvents = 'none';
          overlay.style.userSelect = 'text';
          overlay.style.padding = '2px';
          overlay.style.borderRadius = '2px';
        } else {
          // Hide empty overlays
          overlay.style.display = 'none';
        }
      });
      
      // Remove all hover and focus effects
      const style = document.createElement('style');
      style.textContent = \`
        .text-overlay:hover,
        .text-overlay:focus {
          border: none !important;
          background: white !important;
          outline: none !important;
          box-shadow: none !important;
          cursor: default !important;
        }
      \`;
      document.head.appendChild(style);
    });
    </script>
    `;
    
    const cleanedHtml = html.replace('</body></html>', script + '</body></html>');
    
    // Create temporary file
    const outputDir = `outputs/${Date.now()}`;
    if (!fs.existsSync('outputs')) {
      fs.mkdirSync('outputs', { recursive: true });
    }
    fs.mkdirSync(outputDir, { recursive: true });
    
    const filepath = path.join(outputDir, filename || 'final_document.html');
    
    fs.writeFileSync(filepath, cleanedHtml);
    
    // Send file for download
    res.download(filepath, filename || 'final_document.html', (err) => {
      if (err) {
        console.error("Download error:", err);
      }
      
      // Cleanup
      setTimeout(() => {
        fs.rmSync(outputDir, { recursive: true, force: true });
      }, 60000); // Clean up after 1 minute
    });

  } catch (error) {
    console.error("Download single error:", error);
    res.status(500).json({ error: "Download failed" });
  }
});

app.listen(PORT, () => {
  console.log(`✅ Server running on http://localhost:${PORT}`);
});
