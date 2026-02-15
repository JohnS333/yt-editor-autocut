from PIL import Image, ImageDraw, ImageFont
import os

# Create icons directory if it doesn't exist
os.makedirs('icons', exist_ok=True)

# Define icon sizes
sizes = [16, 48, 128]

for size in sizes:
    # Create a new image with a dark background
    img = Image.new('RGB', (size, size), color='#1a1a1a')
    draw = ImageDraw.Draw(img)
    
    # Draw a blue circle
    padding = size // 8
    draw.ellipse([padding, padding, size - padding, size - padding], 
                 outline='#3ea6ff', width=max(1, size // 32))
    
    # Draw scissors representation (simplified)
    center = size // 2
    if size >= 48:
        # Draw simple scissor handles (circles)
        handle_size = size // 8
        draw.ellipse([center - size//4 - handle_size, center - size//6 - handle_size,
                     center - size//4 + handle_size, center - size//6 + handle_size],
                    fill='#3ea6ff')
        draw.ellipse([center + size//4 - handle_size, center - size//6 - handle_size,
                     center + size//4 + handle_size, center - size//6 + handle_size],
                    fill='#3ea6ff')
        
        # Draw blades (lines)
        draw.line([center - size//4, center - size//6, center, center + size//4], 
                 fill='#3ea6ff', width=max(2, size // 32))
        draw.line([center + size//4, center - size//6, center, center + size//4], 
                 fill='#3ea6ff', width=max(2, size // 32))
    
    # Save the image
    img.save(f'icons/icon{size}.png', 'PNG')
    print(f'Created icon{size}.png')

print('All icons created successfully!')
