import os

html_dir = 'templates'
files_to_update = ['index.html', 'markets.html', 'converter.html', 'heatmap.html', 'portfolio.html', 'powerbi.html']

old_avatar = '<div class="profile-avatar"><img src="https://i.pravatar.cc/150?img=11" alt="Profile"></div>'
new_avatar = '''<div class="profile-avatar" id="profile-avatar-btn" style="cursor: pointer;" title="Change Profile Picture">
                        <img id="profile-img" src="https://i.pravatar.cc/150?img=11" alt="Profile">
                        <input type="file" id="profile-upload" accept="image/*" style="display: none;">
                    </div>'''

script_tag = "<script src=\"{{ url_for('static', filename='js/common.js') }}\"></script>\n</body>"

for file_name in files_to_update:
    filepath = os.path.join(html_dir, file_name)
    if os.path.exists(filepath):
        with open(filepath, 'r', encoding='utf-8') as f:
            content = f.read()
        
        # Replace avatar if it's the old one
        content = content.replace(old_avatar, new_avatar)
        
        # Add common.js before </body> if not present
        if 'common.js' not in content:
            content = content.replace('</body>', script_tag)
            
        with open(filepath, 'w', encoding='utf-8') as f:
            f.write(content)

print("HTML files updated successfully.")
