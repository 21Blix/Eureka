import time
import re
import os

# Path to the index.html file
html_path = os.path.join(os.path.dirname(__file__), "index.html")

try:
    with open(html_path, "r", encoding="utf-8") as f:
        content = f.read()

    # Generate a new timestamp version
    timestamp = int(time.time())
    
    # Update the script tag to include the new version parameter
    # e.g., src="/src/main.jsx" becomes src="/src/main.jsx?v=123456789"
    new_content = re.sub(
        r'src="/src/main\.jsx(\?v=\d+)?"', 
        f'src="/src/main.jsx?v={timestamp}"', 
        content
    )

    with open(html_path, "w", encoding="utf-8") as f:
        f.write(new_content)

    print(f"✅ Successfully updated index.html with cache-buster version: v={timestamp}")
    print("You can now refresh your browser without needing a hard reset!")

except FileNotFoundError:
    print(f"❌ Error: Could not find {html_path}. Make sure this script is in your study-manager folder.")
except Exception as e:
    print(f"❌ An error occurred: {e}")
