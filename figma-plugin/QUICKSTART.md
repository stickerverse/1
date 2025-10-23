# Quick Start Guide

Get your Image to Component AI plugin running in 5 minutes!

## Prerequisites

- ✅ Figma Desktop App installed
- ✅ Node.js 16+ installed
- ✅ OpenAI API key OR Anthropic API key

## Step 1: Build the Plugin (2 minutes)

```bash
cd figma-plugin
npm install
npm run build
```

You should see:
```
✓ Built code.js
✓ Built ui/ui.js
```

## Step 2: Load in Figma (1 minute)

1. Open Figma Desktop App
2. Click `Plugins` → `Development` → `Import plugin from manifest...`
3. Navigate to `figma-plugin` folder and select `manifest.json`
4. Plugin is now loaded!

## Step 3: Get API Key (1 minute)

### Option A: OpenAI (GPT-4o)
1. Go to https://platform.openai.com/api-keys
2. Create new secret key
3. Copy the key (starts with `sk-...`)

### Option B: Anthropic (Claude)
1. Go to https://console.anthropic.com/settings/keys
2. Create new API key
3. Copy the key (starts with `sk-ant-...`)

## Step 4: Use the Plugin (1 minute)

1. In Figma, run the plugin:
   - `Plugins` → `Development` → `Image to Component AI`

2. Configure:
   - Select AI provider (OpenAI or Anthropic)
   - Paste your API key
   - Click outside the field to save

3. Upload & Generate:
   - Click the upload area
   - Select a UI screenshot (PNG, JPG, WEBP)
   - Click "Generate Components"
   - Wait 15-30 seconds
   - Components appear in Figma!

## Example Workflow

```
1. Take screenshot of any UI design
   (website, app, Figma design, Sketch, etc.)

2. Upload to plugin

3. AI detects:
   ✓ Buttons, inputs, navigation
   ✓ Layout structure (auto-layout)
   ✓ Colors, fonts, spacing
   ✓ Component hierarchy

4. Plugin creates:
   ✓ Figma frames with auto-layout
   ✓ Text nodes with proper styling
   ✓ Reusable components
   ✓ Design tokens (local styles)
```

## Tips for Best Results

### Screenshot Quality
- ✅ Use high-resolution images (1200px+ width)
- ✅ Clear, crisp UI elements
- ✅ Full contrast (avoid low-contrast designs)
- ❌ Avoid blurry or pixelated screenshots
- ❌ Don't include browser chrome/UI

### Component Detection
- ✅ Simple, clean layouts work best
- ✅ Standard UI components (buttons, inputs, cards)
- ✅ Clear visual hierarchy
- ❌ Very complex overlapping elements may need adjustment
- ❌ Hand-drawn sketches may have lower accuracy

### Cost Management
- Each image costs ~$0.05-0.15
- Start with small test images
- Use lower-resolution for testing
- Production images: full resolution

## Troubleshooting

### "Please enter your API key"
- Make sure you pasted the full key
- Click outside the input field to save
- Refresh plugin if needed

### "API request failed"
- Check your API key is valid
- Verify you have credits (OpenAI) or access (Anthropic)
- Check internet connection

### "No components detected"
- Try a different screenshot
- Ensure image shows clear UI elements
- Try switching AI providers

### Plugin won't load
- Make sure you ran `npm run build`
- Check that `code.js` exists in plugin folder
- Restart Figma Desktop App

## Next Steps

- 📖 Read [README.md](README.md) for full documentation
- 🏗️ Read [ARCHITECTURE.md](ARCHITECTURE.md) to understand how it works
- 💻 Read [DEVELOPMENT.md](DEVELOPMENT.md) to customize the plugin
- 🐛 Report issues on GitHub

## Support

Questions? Check:
1. This guide first
2. [README.md](README.md) for detailed docs
3. [DEVELOPMENT.md](DEVELOPMENT.md) for technical details
4. GitHub Issues for community support

---

**Ready to convert your first UI? Let's go!** 🚀
