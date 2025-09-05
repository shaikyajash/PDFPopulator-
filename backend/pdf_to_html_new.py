import fitz  # PyMuPDF
import sys
import io
import html
import base64


# Reconfigure stdout to use UTF-8 encoding
sys.stdout = io.TextIOWrapper(sys.stdout.buffer, encoding='utf-8')

def convert_pdf_to_html(pdf_path):
    """
    Converts a PDF file to an HTML file with perfect visual fidelity using images
    as background and overlaid editable text elements.
    """
    try:
        # Open the PDF file
        doc = fitz.open(pdf_path)
        
        html_content = """<html>
<head>
    <meta charset='UTF-8'>
    <style>
        body { margin: 0; background-color: #f0f0f0; display: flex; flex-direction: column; align-items: center; }
        .page-container { 
            position: relative; 
            margin: 20px 0; 
            box-shadow: 0 0 10px rgba(0,0,0,0.5);
            background-color: white;
        }
        .page-image { 
            display: block; 
            width: 100%; 
            height: auto; 
        }
        .text-overlay { 
            position: absolute; 
            background: transparent; 
            border: none; 
            padding: 2px; 
            font-family: Arial, sans-serif;
            cursor: text;
            min-width: 20px;
            min-height: 16px;
            color: transparent;
            outline: none;
            resize: none;
            overflow: hidden;
            z-index: 10;
            letter-spacing: normal;
            word-spacing: normal;
            white-space: nowrap;
        }
        .text-overlay:hover { 
            border: 1px dashed rgba(0, 122, 204, 0.5);
            color: #000;
            background: rgba(255, 255, 255, 0.8);
        }
        .text-overlay:focus { 
            color: #000;
            background: white;
            border: 1px solid #007ACC;
            outline: none;
            box-shadow: 0 0 3px rgba(0, 122, 204, 0.3);
            z-index: 20;
        }
    </style>
</head>
<body>"""

        for page_num in range(len(doc)):
            page = doc.load_page(page_num)
            
            # Get page dimensions
            page_width = page.rect.width
            page_height = page.rect.height
            
            # Render page as background image
            pix = page.get_pixmap(dpi=200)
            img_bytes = pix.tobytes("png")
            img_base64 = base64.b64encode(img_bytes).decode('utf-8')
            img_data_uri = f"data:image/png;base64,{img_base64}"
            
            # Calculate scale factor
            scale_factor = pix.width / page_width
            
            html_content += f'''<div class="page-container" style="width: {pix.width}px; height: {pix.height}px;">
    <img src="{img_data_uri}" alt="Page {page_num + 1}" class="page-image" style="width: {pix.width}px; height: {pix.height}px;">'''
            
            # Extract text blocks
            blocks = page.get_text("dict")["blocks"]
            
            for block in blocks:
                if block.get('type') == 0:  # Text block
                    for line in block.get('lines', []):
                        for span in line.get('spans', []):
                            if span['text'].strip():
                                bbox = span['bbox']
                                text = span['text']
                                font_size = span['size']
                                font_name = span['font']
                                color = span['color']
                                flags = span['flags']
                                
                                # Convert color to hex
                                if color == 0:
                                    color_hex = '#000000'
                                else:
                                    b = color & 255
                                    g = (color >> 8) & 255
                                    r = (color >> 16) & 255
                                    color_hex = f'#{r:02x}{g:02x}{b:02x}'
                                
                                # Font styling
                                font_weight = 'bold' if flags & 2**4 else 'normal'
                                font_style = 'italic' if flags & 2**1 else 'normal'
                                text_decoration = 'underline' if flags & 2**0 else 'none'
                                
                                # Scale coordinates
                                x = bbox[0] * scale_factor
                                y = bbox[1] * scale_factor
                                width = (bbox[2] - bbox[0]) * scale_factor
                                height = (bbox[3] - bbox[1]) * scale_factor
                                scaled_font_size = font_size * scale_factor * 0.75
                                
                                escaped_text = html.escape(text.strip())
                                
                                html_content += f'''
    <div class="text-overlay" contenteditable="true" 
         style="left: {x}px; top: {y}px; width: {width}px; height: {height}px; font-size: {scaled_font_size}px; color: {color_hex}; font-family: {font_name}; font-weight: {font_weight}; font-style: {font_style}; text-decoration: {text_decoration};" 
         data-original-color="{color_hex}" data-original-font-family="{font_name}" data-original-font-weight="{font_weight}" data-original-font-style="{font_style}" data-original-text-decoration="{text_decoration}">{escaped_text}</div>'''
            
            html_content += '</div>'  # Close page-container

        html_content += "</body></html>"
        
        # Print the HTML content
        print(html_content)
        
    except Exception as e:
        print(f"An error occurred: {e}", file=sys.stderr)
    finally:
        if 'doc' in locals() and doc:
            doc.close()

if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python pdf_to_html.py <input.pdf>", file=sys.stderr)
        sys.exit(1)
    
    input_pdf = sys.argv[1]
    convert_pdf_to_html(input_pdf)
