// UI code for the Figma plugin
// Handles image upload, AI processing, and communication with main plugin

interface Config {
  apiProvider: 'openai' | 'anthropic';
  apiKey: string;
  model: string;
}

interface DetectedComponent {
  type: string;
  bounds: { x: number; y: number; width: number; height: number };
  confidence: number;
  text?: string;
  styles?: any;
  children?: DetectedComponent[];
  properties?: any;
}

interface DesignTokens {
  colors: Array<{ name: string; value: string; usage: string[] }>;
  typography: Array<{ name: string; fontSize: number; fontFamily: string; fontWeight: string }>;
  spacing: Array<{ name: string; value: number }>;
  borderRadius: Array<{ name: string; value: number }>;
  shadows: Array<{ name: string; value: string }>;
}

// Get DOM elements
const uploadButton = document.getElementById('upload-button') as HTMLButtonElement;
const imageInput = document.getElementById('image-input') as HTMLInputElement;
const previewContainer = document.getElementById('preview-container') as HTMLDivElement;
const imagePreview = document.getElementById('image-preview') as HTMLImageElement;
const processButton = document.getElementById('process-button') as HTMLButtonElement;
const cancelButton = document.getElementById('cancel-button') as HTMLButtonElement;
const statusText = document.getElementById('status-text') as HTMLParagraphElement;
const progressBar = document.getElementById('progress-bar') as HTMLDivElement;
const apiProviderSelect = document.getElementById('api-provider') as HTMLSelectElement;
const apiKeyInput = document.getElementById('api-key') as HTMLInputElement;

// State
let uploadedImage: File | null = null;
let uploadedImageDataUrl: string | null = null;

// Load saved config
loadConfig();

// Event listeners
uploadButton.addEventListener('click', () => {
  imageInput.click();
});

imageInput.addEventListener('change', async (e) => {
  const file = (e.target as HTMLInputElement).files?.[0];
  if (file) {
    uploadedImage = file;
    const reader = new FileReader();
    reader.onload = (e) => {
      uploadedImageDataUrl = e.target?.result as string;
      imagePreview.src = uploadedImageDataUrl;
      previewContainer.style.display = 'block';
      processButton.disabled = false;
      updateStatus('Image loaded. Click "Generate Components" to process.', 'success');
    };
    reader.readAsDataURL(file);
  }
});

processButton.addEventListener('click', async () => {
  if (!uploadedImage || !uploadedImageDataUrl) {
    updateStatus('Please upload an image first.', 'error');
    return;
  }

  const config = getConfig();
  if (!config.apiKey) {
    updateStatus('Please enter your API key.', 'error');
    return;
  }

  try {
    processButton.disabled = true;
    updateStatus('Processing image with AI...', 'loading');
    setProgress(10);

    // Process the image with AI
    const result = await processImageWithAI(uploadedImageDataUrl, config);

    setProgress(90);
    updateStatus('Creating Figma components...', 'loading');

    // Send to plugin code for Figma node creation
    parent.postMessage(
      {
        pluginMessage: {
          type: 'process-image',
          data: result,
        },
      },
      '*'
    );

    setProgress(100);
    updateStatus('Components generated successfully!', 'success');
  } catch (error) {
    updateStatus(`Error: ${error.message}`, 'error');
    processButton.disabled = false;
  }
});

cancelButton.addEventListener('click', () => {
  parent.postMessage({ pluginMessage: { type: 'cancel' } }, '*');
});

apiKeyInput.addEventListener('blur', () => {
  saveConfig();
});

apiProviderSelect.addEventListener('change', () => {
  saveConfig();
});

/**
 * Process image with AI to detect components
 */
async function processImageWithAI(imageDataUrl: string, config: Config) {
  setProgress(20);

  if (config.apiProvider === 'openai') {
    return await processWithOpenAI(imageDataUrl, config);
  } else {
    return await processWithClaude(imageDataUrl, config);
  }
}

/**
 * Process image with OpenAI GPT-4o
 */
async function processWithOpenAI(imageDataUrl: string, config: Config) {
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
  "components": [
    {
      "type": "button",
      "bounds": { "x": 0, "y": 0, "width": 120, "height": 40 },
      "confidence": 0.95,
      "text": "Click me",
      "styles": {
        "backgroundColor": "#007AFF",
        "color": "#FFFFFF",
        "fontSize": 14,
        "fontFamily": "Inter",
        "fontWeight": "500",
        "borderRadius": 8,
        "padding": { "top": 12, "right": 16, "bottom": 12, "left": 16 }
      },
      "properties": {
        "layoutMode": "HORIZONTAL",
        "primaryAxisSizingMode": "AUTO",
        "counterAxisSizingMode": "AUTO",
        "itemSpacing": 8,
        "paddingLeft": 16,
        "paddingRight": 16,
        "paddingTop": 12,
        "paddingBottom": 12
      },
      "children": []
    }
  ],
  "tokens": {
    "colors": [
      { "name": "primary", "value": "#007AFF", "usage": ["button-background"] }
    ],
    "typography": [
      { "name": "button-text", "fontSize": 14, "fontFamily": "Inter", "fontWeight": "500" }
    ],
    "spacing": [
      { "name": "spacing-md", "value": 16 }
    ],
    "borderRadius": [
      { "name": "radius-md", "value": 8 }
    ],
    "shadows": [
      { "name": "shadow-sm", "value": "0px 2px 4px rgba(0,0,0,0.1)" }
    ]
  },
  "width": 1200,
  "height": 800
}`;

  setProgress(30);

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${config.apiKey}`,
    },
    body: JSON.stringify({
      model: config.model,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'text',
              text: prompt,
            },
            {
              type: 'image_url',
              image_url: {
                url: imageDataUrl,
              },
            },
          ],
        },
      ],
      max_tokens: 4000,
      temperature: 0.2,
    }),
  });

  setProgress(70);

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error?.message || 'OpenAI API request failed');
  }

  const data = await response.json();
  const content = data.choices[0]?.message?.content;

  if (!content) {
    throw new Error('No response from OpenAI');
  }

  // Parse JSON from response
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('Could not parse JSON from response');
  }

  const result = JSON.parse(jsonMatch[0]);

  // Convert image to Uint8Array
  const imageBlob = await fetch(imageDataUrl).then((r) => r.blob());
  const imageArrayBuffer = await imageBlob.arrayBuffer();
  const imageData = new Uint8Array(imageArrayBuffer);

  return {
    components: result.components,
    tokens: result.tokens,
    imageData,
    width: result.width,
    height: result.height,
  };
}

/**
 * Process image with Anthropic Claude
 */
async function processWithClaude(imageDataUrl: string, config: Config) {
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

Return a JSON object with the exact structure shown in the example.`;

  setProgress(30);

  // Convert data URL to base64
  const base64Image = imageDataUrl.split(',')[1];

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': config.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: 4000,
      temperature: 0.2,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'image',
              source: {
                type: 'base64',
                media_type: 'image/png',
                data: base64Image,
              },
            },
            {
              type: 'text',
              text: prompt,
            },
          ],
        },
      ],
    }),
  });

  setProgress(70);

  if (!response.ok) {
    const error = await response.json();
    throw new Error(error.error?.message || 'Claude API request failed');
  }

  const data = await response.json();
  const content = data.content[0]?.text;

  if (!content) {
    throw new Error('No response from Claude');
  }

  // Parse JSON from response
  const jsonMatch = content.match(/\{[\s\S]*\}/);
  if (!jsonMatch) {
    throw new Error('Could not parse JSON from response');
  }

  const result = JSON.parse(jsonMatch[0]);

  // Convert image to Uint8Array
  const imageBlob = await fetch(imageDataUrl).then((r) => r.blob());
  const imageArrayBuffer = await imageBlob.arrayBuffer();
  const imageData = new Uint8Array(imageArrayBuffer);

  return {
    components: result.components,
    tokens: result.tokens,
    imageData,
    width: result.width,
    height: result.height,
  };
}

/**
 * Update status message
 */
function updateStatus(message: string, type: 'success' | 'error' | 'loading' | 'info') {
  statusText.textContent = message;
  statusText.className = `status-text status-${type}`;
}

/**
 * Update progress bar
 */
function setProgress(percent: number) {
  progressBar.style.width = `${percent}%`;
}

/**
 * Get configuration
 */
function getConfig(): Config {
  return {
    apiProvider: apiProviderSelect.value as 'openai' | 'anthropic',
    apiKey: apiKeyInput.value,
    model:
      apiProviderSelect.value === 'openai'
        ? 'gpt-4o'
        : 'claude-3-7-sonnet-20250219',
  };
}

/**
 * Save configuration to localStorage
 */
function saveConfig() {
  const config = getConfig();
  localStorage.setItem('figma-plugin-config', JSON.stringify(config));
}

/**
 * Load configuration from localStorage
 */
function loadConfig() {
  const saved = localStorage.getItem('figma-plugin-config');
  if (saved) {
    try {
      const config = JSON.parse(saved);
      apiProviderSelect.value = config.apiProvider || 'openai';
      apiKeyInput.value = config.apiKey || '';
    } catch (e) {
      console.error('Error loading config:', e);
    }
  }
}
