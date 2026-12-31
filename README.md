# ToonID — 3D Cartoon Character Identifier

A futuristic 3D animated web app that identifies cartoon, anime, comic, and animated movie characters from uploaded images using **Google Gemini Vision AI**, complete with a **Real Anime Fight Scene Theater**, **Three.js 3D scenes**, and **GSAP animations**.

## Features
- **AI Character Identification**: Identifies character name, series, confidence level, description, appearance, personality, special powers, abilities, friends/team, and first appearance.
- **Real Anime Fight Scene Theater**: Automatically embeds real widescreen fight scenes of the identified character, plus an interactive **Power VFX Stage** tab.
- **Futuristic 3D UI**: Dark neon purple/cyan/pink glassmorphism design with Three.js floating particles & 3D objects, a 3D crystal loading animation, GSAP transitions, cursor glow, and WebGL fallback.
- **Privacy First**: Uploaded images are processed strictly in memory (never saved to disk), and `GEMINI_API_KEY` stays server-side in `.env`.

## Setup & Run
1. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
2. Create a `.env` file in the project root with your Gemini API key:
   ```env
   GEMINI_API_KEY=your_api_key_here
   ```
3. Run the Flask app:
   ```bash
   python app.py
   ```
4. Open **http://127.0.0.1:5000** in your browser.
