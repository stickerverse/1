# Development Guide

## Overview

This guide provides detailed information for developers working on the Image to Component AI plugin.

## Architecture

### Plugin Structure

Figma plugins consist of two separate execution contexts:

1. **Main Plugin Code** (`code.ts`)
   - Runs in Figma's sandbox environment
   - Has access to the Figma Plugin API
   - NO access to browser APIs (fetch, localStorage, etc.)
   - Communicates with UI via `postMessage`

2. **UI Code** (`ui.ts` + `ui.html`)
   - Runs in an iframe with standard browser environment
   - Has access to browser APIs (fetch, localStorage, DOM)
   - NO direct access to Figma API
   - Communicates with main code via `postMessage`

### Data Flow

```
User uploads image (ui.html)
    ↓
Image converted to base64 (ui.ts)
    ↓
Sent to AI API (OpenAI/Anthropic) (ui.ts)
    ↓
AI returns component data
    ↓
postMessage to main plugin (ui.ts)
    ↓
Create Figma nodes (code.ts)
    ↓
Components appear in Figma
```

## Development Setup

### 1. Install Dependencies

```bash
npm install
```

This installs:
- `@figma/plugin-typings`: TypeScript types for Figma API
- `typescript`: TypeScript compiler
- `concurrently`: Run multiple build processes

### 2. Development Workflow

Start watch mode for auto-compilation:

```bash
npm run watch
```

This runs two TypeScript compilers in parallel:
- Watches `src/code.ts` → compiles to `code.js`
- Watches `ui/ui.ts` → compiles to `ui/ui.js`

### 3. Testing in Figma

1. Open Figma Desktop App
2. Load plugin: `Plugins` → `Development` → `Import plugin from manifest...`
3. Make changes to TypeScript files
4. Reload plugin in Figma: `Plugins` → `Development` → `Image to Component AI`
   - Or use keyboard shortcut: `Cmd/Ctrl + Option/Alt + P` then select plugin

### 4. Debugging

**Main Plugin Code (`code.ts`):**
- Use `console.log()` - appears in Figma's DevTools
- Open DevTools: `Plugins` → `Development` → `Open Console`
- Or use `figma.notify()` for user-visible messages

**UI Code (`ui.ts`):**
- Right-click plugin UI → `Inspect`
- Opens Chrome DevTools for iframe
- Full debugging capabilities (breakpoints, network, etc.)

## Code Organization

### Main Plugin Code (`src/code.ts`)

**Key Functions:**

- `createComponentsFromDetection()`: Main entry point for component creation
- `createNodeFromComponent()`: Routes to specific component creators
- `createButton()`, `createInput()`, etc.: Component-specific creators
- `applyAutoLayout()`: Applies Figma auto-layout properties
- `createDesignTokens()`: Creates local styles from tokens

**Important Patterns:**

```typescript
// Always load fonts before setting text
await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
text.characters = 'Hello';

// Auto-layout on frames
frame.layoutMode = 'HORIZONTAL';
frame.primaryAxisSizingMode = 'AUTO'; // hug
frame.counterAxisSizingMode = 'FIXED'; // fixed

// Creating components
const component = figma.createComponent();
component.name = 'Button';
// Add children, then...
const instance = component.createInstance();
```

### UI Code (`ui/ui.ts`)

**Key Functions:**

- `processImageWithAI()`: Routes to correct AI provider
- `processWithOpenAI()`: Handles OpenAI GPT-4o requests
- `processWithClaude()`: Handles Anthropic Claude requests
- `updateStatus()`: Updates UI status messages
- `saveConfig()` / `loadConfig()`: Persists settings

**Important Patterns:**

```typescript
// Send message to main plugin code
parent.postMessage(
  {
    pluginMessage: {
      type: 'process-image',
      data: result
    }
  },
  '*'
);

// localStorage for settings
localStorage.setItem('key', JSON.stringify(data));
const saved = localStorage.getItem('key');

// Fetch with proper error handling
const response = await fetch(url, options);
if (!response.ok) {
  const error = await response.json();
  throw new Error(error.message);
}
```

## AI Integration

### Prompt Engineering

The AI prompt is critical for quality results. Key elements:

1. **Structured Output**: Request JSON with exact schema
2. **Detailed Instructions**: Specify all fields and types
3. **Examples**: Show expected output format
4. **Context**: Explain what you're trying to achieve

**Current Prompt Strategy:**

```typescript
const prompt = `Analyze this UI screenshot and extract detailed component information.

For each UI component you detect, provide:
1. Component type (button, input, text, heading, card, navigation, modal, icon, image, container)
2. Exact bounding box coordinates (x, y, width, height)
3. Confidence score (0-1)
4. Text content if applicable
5. Styles (backgroundColor, color, fontSize, fontFamily, fontWeight, borderRadius, padding, border)
6. Layout properties (layoutMode: HORIZONTAL/VERTICAL/NONE, sizing modes, spacing)
7. Hierarchical relationships (parent-child)

Also extract design tokens:
- Colors: all unique colors used with semantic names
- Typography: font sizes, families, and weights
- Spacing: padding and margin values
- Border radius values
- Shadow effects

Return a JSON object with this exact structure:
{
  "components": [ ... ],
  "tokens": { ... },
  "width": 1200,
  "height": 800
}`;
```

### Response Parsing

AI responses may include markdown formatting around JSON:

```typescript
// Extract JSON from response
const jsonMatch = content.match(/\{[\s\S]*\}/);
if (!jsonMatch) {
  throw new Error('Could not parse JSON from response');
}
const result = JSON.parse(jsonMatch[0]);
```

## Component Detection Algorithm

### divRIOTS-Inspired Approach

This plugin adapts divRIOTS' HTML-to-Figma algorithm for image-to-Figma:

**Original (divRIOTS):**
1. Parse HTML DOM tree
2. Extract computed CSS styles
3. Detect component patterns
4. Create Figma nodes

**Our Adaptation:**
1. Analyze image with vision AI
2. Extract visual styles
3. Detect component patterns
4. Create Figma nodes

### Detection Hierarchy

```
1. Container Detection
   - Background color changes
   - Visual grouping
   - Spacing patterns

2. Component Classification
   - Visual patterns (rounded rect = button)
   - Text patterns (large bold = heading)
   - Position patterns (top horizontal = navigation)

3. Style Extraction
   - Color sampling from AI
   - Font detection via OCR
   - Spacing measurement from bounds

4. Hierarchy Building
   - Nested containers → parent-child
   - Visual grouping → siblings
   - Z-index → layer order
```

## Auto-Layout Translation

### CSS to Figma Mapping

| CSS Property | Figma Property | Notes |
|-------------|----------------|-------|
| `display: flex` | `layoutMode: 'HORIZONTAL'/'VERTICAL'` | Based on flex-direction |
| `flex-direction: row` | `layoutMode: 'HORIZONTAL'` | Default |
| `flex-direction: column` | `layoutMode: 'VERTICAL'` | Common for cards |
| `gap: 16px` | `itemSpacing: 16` | Direct mapping |
| `padding: 12px` | `paddingTop/Right/Bottom/Left: 12` | Per-side |
| `justify-content: center` | `primaryAxisAlignItems: 'CENTER'` | Axis-dependent |
| `align-items: center` | `counterAxisAlignItems: 'CENTER'` | Cross-axis |
| `width: auto` | `primaryAxisSizingMode: 'AUTO'` | Hug contents |
| `flex-grow: 1` | `layoutGrow: 1` | Fill container |

### Sizing Modes

**Primary Axis Sizing:**
- `FIXED`: Fixed width/height
- `AUTO`: Hug contents (like `width: fit-content`)

**Counter Axis Sizing:**
- `FIXED`: Fixed cross-dimension
- `AUTO`: Hug contents

**Children:**
- `layoutGrow: 0`: Fixed size
- `layoutGrow: 1`: Fill available space

## Design Tokens

### Token Structure

```typescript
interface DesignTokens {
  colors: Array<{
    name: string;        // e.g., "primary"
    value: string;       // e.g., "#007AFF"
    usage: string[];     // e.g., ["button-background", "link-text"]
  }>;
  typography: Array<{
    name: string;        // e.g., "heading-1"
    fontSize: number;    // e.g., 32
    fontFamily: string;  // e.g., "Inter"
    fontWeight: string;  // e.g., "700"
  }>;
  spacing: Array<{
    name: string;        // e.g., "spacing-md"
    value: number;       // e.g., 16
  }>;
  // ... etc
}
```

### Creating Local Styles

```typescript
// Color style
const style = figma.createPaintStyle();
style.name = `Colors/${token.name}`;
style.paints = [{
  type: 'SOLID',
  color: hexToRgb(token.value)
}];

// Text style
const textStyle = figma.createTextStyle();
textStyle.name = `Typography/${token.name}`;
textStyle.fontSize = token.fontSize;
textStyle.fontName = { family: token.fontFamily, style: token.fontWeight };

// Effect style (shadows)
const effectStyle = figma.createEffectStyle();
effectStyle.name = `Shadows/${token.name}`;
effectStyle.effects = [{
  type: 'DROP_SHADOW',
  /* ... */
}];
```

## Testing

### Unit Testing (Future)

Currently no unit tests, but recommended structure:

```typescript
// tests/code.test.ts
import { hexToRgb } from '../src/code';

describe('hexToRgb', () => {
  it('converts hex to RGB', () => {
    expect(hexToRgb('#FF0000')).toEqual({ r: 1, g: 0, b: 0 });
  });
});
```

### Integration Testing

Manual testing checklist:

- [ ] Upload various image formats (PNG, JPG, WEBP)
- [ ] Test with simple layouts (single button)
- [ ] Test with complex layouts (full page)
- [ ] Verify auto-layout is applied correctly
- [ ] Check design tokens are created
- [ ] Test both OpenAI and Claude
- [ ] Verify error handling (invalid API key, network errors)

## Performance Optimization

### Current Bottlenecks

1. **AI API Latency**: 10-30 seconds per image
2. **Image Upload**: Large images take longer
3. **Figma Node Creation**: Many components can slow UI

### Optimization Strategies

**AI Processing:**
- Reduce image size before sending (max 2048px)
- Lower temperature for faster inference
- Use streaming responses (future)

**Component Creation:**
- Batch node creation
- Yield to UI periodically: `await new Promise(resolve => setTimeout(resolve, 0))`
- Show progress updates

**Example:**
```typescript
for (let i = 0; i < components.length; i++) {
  await createComponent(components[i]);

  // Yield every 10 components
  if (i % 10 === 0) {
    await new Promise(resolve => setTimeout(resolve, 0));
    figma.notify(`Creating components... ${i}/${components.length}`);
  }
}
```

## Common Issues

### Font Loading Errors

**Problem:** `Font is not available` error

**Solution:**
```typescript
try {
  await figma.loadFontAsync({ family: desiredFont, style: desiredStyle });
  return { family: desiredFont, style: desiredStyle };
} catch (e) {
  // Fallback to Inter
  await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
  return { family: 'Inter', style: 'Regular' };
}
```

### Message Passing Issues

**Problem:** UI and main code not communicating

**Solution:**
- Check `parent.postMessage` syntax
- Verify `figma.ui.onmessage` handler
- Use `pluginMessage` wrapper
- Check browser console for errors

### JSON Parsing Errors

**Problem:** AI returns invalid JSON

**Solution:**
```typescript
// Extract JSON from markdown
const jsonMatch = content.match(/```json\n?([\s\S]*?)\n?```/)
  || content.match(/\{[\s\S]*\}/);

if (!jsonMatch) {
  throw new Error('No JSON found in response');
}

const jsonStr = jsonMatch[1] || jsonMatch[0];
const result = JSON.parse(jsonStr);
```

## Future Enhancements

### YOLOv8 Integration

Replace AI API with local YOLOv8 model:

```typescript
// Pseudocode
const detections = await yolov8.detect(imageData);
const components = detections.map(d => ({
  type: d.class,
  bounds: d.bbox,
  confidence: d.score
}));
```

**Pros:**
- Free (no API costs)
- Faster (local inference)
- More accurate for UI detection

**Cons:**
- Requires training
- Larger bundle size
- No semantic understanding (need separate LLM for styles)

### Component Variants

Generate state variants (hover, active, disabled):

```typescript
const button = figma.createComponent();
const buttonHover = figma.createComponent();
const buttonActive = figma.createComponent();

const variantSet = figma.combineAsVariants(
  [button, buttonHover, buttonActive],
  figma.currentPage
);

variantSet.name = 'Button';
```

### Design System Matching

Match detected components to existing design system:

```typescript
const existingComponents = figma.root.findAll(
  node => node.type === 'COMPONENT'
);

const match = findBestMatch(detectedComponent, existingComponents);
if (match.similarity > 0.8) {
  return match.component.createInstance();
}
```

## Resources

- [Figma Plugin API Docs](https://www.figma.com/plugin-docs/)
- [Figma Plugin Samples](https://github.com/figma/plugin-samples)
- [OpenAI Vision API](https://platform.openai.com/docs/guides/vision)
- [Anthropic Claude Vision](https://docs.anthropic.com/claude/docs/vision)
- [divRIOTS html.to.design](https://www.figma.com/community/plugin/1159123024924461424/html.to.design)

## Support

For development questions:
- Check this guide first
- Review Figma Plugin API docs
- Ask in Figma Plugin Community
- Create GitHub issue
