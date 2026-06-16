import os
import xml.etree.ElementTree as ET
import time
import requests
from bs4 import BeautifulSoup
from flask import Flask, render_template, jsonify, request

app = Flask(__name__)

CACHE_DURATION = 300  # 5 minutes cache
cache = {
    'data': None,
    'expiry': 0
}

def fetch_and_parse_feed(force_refresh=False):
    global cache
    now = time.time()
    if not force_refresh and cache['data'] and now < cache['expiry']:
        return cache['data']
        
    url = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"
    headers = {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
    }
    response = requests.get(url, headers=headers)
    if response.status_code != 200:
        raise Exception(f"Failed to fetch feed: HTTP {response.status_code}")
        
    root = ET.fromstring(response.content)
    ns = {'atom': 'http://www.w3.org/2005/Atom'}
    
    entries = []
    for entry_el in root.findall('atom:entry', ns):
        title_el = entry_el.find('atom:title', ns)
        updated_el = entry_el.find('atom:updated', ns)
        link_el = entry_el.find('atom:link[@rel="alternate"]', ns)
        if link_el is None:
            link_el = entry_el.find('atom:link', ns)
        content_el = entry_el.find('atom:content', ns)
        id_el = entry_el.find('atom:id', ns)
        
        title = title_el.text if title_el is not None else ""
        updated = updated_el.text if updated_el is not None else ""
        link = link_el.attrib.get('href', '') if link_el is not None else ""
        content_html = content_el.text if content_el is not None else ""
        entry_id = id_el.text if id_el is not None else ""
        
        soup = BeautifulSoup(content_html, 'html.parser')
        updates = []
        h3s = soup.find_all('h3')
        
        # A unique ID for each individual update to allow selection
        update_counter = 0
        
        if h3s:
            for h3 in h3s:
                update_type = h3.get_text().strip()
                
                # Collect siblings until the next h3
                sibling_content = []
                curr = h3.next_sibling
                while curr and curr.name != 'h3':
                    sibling_content.append(str(curr))
                    curr = curr.next_sibling
                
                description_html = "".join(sibling_content).strip()
                sibling_soup = BeautifulSoup(description_html, 'html.parser')
                
                # Remove extra blank lines and clean up text for tweeting
                description_text = sibling_soup.get_text().strip()
                description_text = ' '.join(description_text.split())
                
                # Format clean ID
                clean_title = "".join(x for x in title if x.isalnum())
                update_id = f"{clean_title}_{update_counter}"
                update_counter += 1
                
                updates.append({
                    'id': update_id,
                    'type': update_type,
                    'html': description_html,
                    'text': description_text
                })
        else:
            description_text = soup.get_text().strip()
            description_text = ' '.join(description_text.split())
            clean_title = "".join(x for x in title if x.isalnum())
            updates.append({
                'id': clean_title,
                'type': 'Update',
                'html': content_html,
                'text': description_text
            })
            
        entries.append({
            'date': title,
            'updated': updated,
            'link': link,
            'updates': updates
        })
        
    cache['data'] = entries
    cache['expiry'] = now + CACHE_DURATION
    return entries

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/releases')
def get_releases():
    force_refresh = request.args.get('refresh', 'false').lower() == 'true'
    try:
        data = fetch_and_parse_feed(force_refresh=force_refresh)
        return jsonify({
            'success': True,
            'data': data
        })
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    app.run(debug=True, port=5000)
