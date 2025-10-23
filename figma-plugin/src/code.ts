// Main plugin code - runs in Figma's sandbox environment
// Handles all Figma API interactions and node creation

interface DetectedComponent {
  type: string;
  bounds: { x: number; y: number; width: number; height: number };
  confidence: number;
  text?: string;
  styles?: {
    backgroundColor?: string;
    color?: string;
    fontSize?: number;
    fontFamily?: string;
    fontWeight?: string;
    borderRadius?: number;
    padding?: { top: number; right: number; bottom: number; left: number };
    margin?: { top: number; right: number; bottom: number; left: number };
    border?: { width: number; color: string; style: string };
  };
  children?: DetectedComponent[];
  properties?: {
    layoutMode?: 'HORIZONTAL' | 'VERTICAL' | 'NONE';
    primaryAxisSizingMode?: 'FIXED' | 'AUTO';
    counterAxisSizingMode?: 'FIXED' | 'AUTO';
    itemSpacing?: number;
    paddingLeft?: number;
    paddingRight?: number;
    paddingTop?: number;
    paddingBottom?: number;
  };
}

interface DesignTokens {
  colors: { name: string; value: string; usage: string[] }[];
  typography: { name: string; fontSize: number; fontFamily: string; fontWeight: string }[];
  spacing: { name: string; value: number }[];
  borderRadius: { name: string; value: number }[];
  shadows: { name: string; value: string }[];
}

interface ProcessedImage {
  components: DetectedComponent[];
  tokens: DesignTokens;
  imageData: Uint8Array;
  width: number;
  height: number;
}

// Show UI
figma.showUI(__html__, { width: 500, height: 600 });

// Handle messages from UI
figma.ui.onmessage = async (msg) => {
  if (msg.type === 'process-image') {
    try {
      figma.notify('Processing image...', { timeout: 2000 });

      // Message will contain the processed data from AI
      const data: ProcessedImage = msg.data;

      // Create a frame to hold all components
      const mainFrame = figma.createFrame();
      mainFrame.name = 'AI Generated Components';
      mainFrame.resize(data.width, data.height);

      // Create design token library (local styles)
      await createDesignTokens(data.tokens);

      // Create components from detection
      await createComponentsFromDetection(data.components, mainFrame, data.imageData);

      // Select the created frame
      figma.currentPage.selection = [mainFrame];
      figma.viewport.scrollAndZoomIntoView([mainFrame]);

      figma.notify('✓ Components created successfully!', { timeout: 3000 });
    } catch (error) {
      figma.notify(`Error: ${error.message}`, { error: true });
      console.error('Error processing image:', error);
    }
  } else if (msg.type === 'cancel') {
    figma.closePlugin();
  }
};

/**
 * Create design tokens as Figma local styles
 */
async function createDesignTokens(tokens: DesignTokens) {
  // Create color styles
  for (const colorToken of tokens.colors) {
    const style = figma.createPaintStyle();
    style.name = `Colors/${colorToken.name}`;
    style.paints = [{ type: 'SOLID', color: hexToRgb(colorToken.value) }];
  }

  // Create text styles
  for (const typeToken of tokens.typography) {
    const style = figma.createTextStyle();
    style.name = `Typography/${typeToken.name}`;
    style.fontSize = typeToken.fontSize;
    style.fontName = await getFontName(typeToken.fontFamily, typeToken.fontWeight);
  }

  // Create effect styles for shadows
  for (const shadowToken of tokens.shadows) {
    const style = figma.createEffectStyle();
    style.name = `Shadows/${shadowToken.name}`;
    style.effects = parseShadow(shadowToken.value);
  }
}

/**
 * Create Figma components from detected UI components
 */
async function createComponentsFromDetection(
  components: DetectedComponent[],
  parent: FrameNode,
  imageData: Uint8Array
) {
  for (const component of components) {
    const node = await createNodeFromComponent(component, imageData);
    if (node) {
      parent.appendChild(node);

      // Recursively create children
      if (component.children && component.children.length > 0) {
        if ('appendChild' in node) {
          await createComponentsFromDetection(
            component.children,
            node as FrameNode,
            imageData
          );
        }
      }
    }
  }
}

/**
 * Create a Figma node from a detected component
 */
async function createNodeFromComponent(
  component: DetectedComponent,
  imageData: Uint8Array
): Promise<SceneNode | null> {
  let node: SceneNode;

  switch (component.type.toLowerCase()) {
    case 'button':
      node = await createButton(component);
      break;
    case 'input':
    case 'textfield':
      node = await createInput(component);
      break;
    case 'text':
    case 'heading':
    case 'paragraph':
      node = await createText(component);
      break;
    case 'image':
      node = await createImage(component, imageData);
      break;
    case 'card':
    case 'container':
      node = createContainer(component);
      break;
    case 'navigation':
    case 'navbar':
      node = createNavigation(component);
      break;
    case 'modal':
    case 'dialog':
      node = createModal(component);
      break;
    case 'icon':
      node = createIcon(component);
      break;
    default:
      node = createContainer(component);
  }

  // Apply common properties
  applyCommonStyles(node, component);

  // Apply auto-layout if specified
  if (component.properties && 'layoutMode' in node) {
    applyAutoLayout(node as FrameNode, component.properties);
  }

  return node;
}

/**
 * Create a button component
 */
async function createButton(component: DetectedComponent): Promise<ComponentNode> {
  const button = figma.createComponent();
  button.name = 'Button';
  button.resize(component.bounds.width, component.bounds.height);

  // Set as auto-layout
  button.layoutMode = 'HORIZONTAL';
  button.primaryAxisAlignItems = 'CENTER';
  button.counterAxisAlignItems = 'CENTER';
  button.paddingLeft = component.styles?.padding?.left || 16;
  button.paddingRight = component.styles?.padding?.right || 16;
  button.paddingTop = component.styles?.padding?.top || 12;
  button.paddingBottom = component.styles?.padding?.bottom || 12;
  button.primaryAxisSizingMode = 'AUTO';
  button.counterAxisSizingMode = 'AUTO';

  // Add background
  if (component.styles?.backgroundColor) {
    button.fills = [{ type: 'SOLID', color: hexToRgb(component.styles.backgroundColor) }];
  }

  // Add border radius
  if (component.styles?.borderRadius) {
    button.cornerRadius = component.styles.borderRadius;
  }

  // Add text
  if (component.text) {
    const text = figma.createText();
    await figma.loadFontAsync({ family: 'Inter', style: 'Medium' });
    text.characters = component.text;
    text.fontSize = component.styles?.fontSize || 14;

    if (component.styles?.color) {
      text.fills = [{ type: 'SOLID', color: hexToRgb(component.styles.color) }];
    }

    button.appendChild(text);
  }

  // Create variants for different states
  return button;
}

/**
 * Create an input field component
 */
async function createInput(component: DetectedComponent): Promise<ComponentNode> {
  const input = figma.createComponent();
  input.name = 'Input';
  input.resize(component.bounds.width, component.bounds.height);

  // Set as auto-layout
  input.layoutMode = 'HORIZONTAL';
  input.primaryAxisAlignItems = 'CENTER';
  input.counterAxisAlignItems = 'CENTER';
  input.paddingLeft = component.styles?.padding?.left || 12;
  input.paddingRight = component.styles?.padding?.right || 12;
  input.paddingTop = component.styles?.padding?.top || 8;
  input.paddingBottom = component.styles?.padding?.bottom || 8;
  input.primaryAxisSizingMode = 'FILL';
  input.counterAxisSizingMode = 'FIXED';

  // Add background and border
  if (component.styles?.backgroundColor) {
    input.fills = [{ type: 'SOLID', color: hexToRgb(component.styles.backgroundColor) }];
  }

  if (component.styles?.border) {
    input.strokes = [{ type: 'SOLID', color: hexToRgb(component.styles.border.color) }];
    input.strokeWeight = component.styles.border.width;
  }

  if (component.styles?.borderRadius) {
    input.cornerRadius = component.styles.borderRadius;
  }

  // Add placeholder text
  const text = figma.createText();
  await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
  text.characters = component.text || 'Placeholder';
  text.fontSize = component.styles?.fontSize || 14;
  text.fills = [{ type: 'SOLID', color: { r: 0.6, g: 0.6, b: 0.6 } }];

  input.appendChild(text);

  return input;
}

/**
 * Create a text node
 */
async function createText(component: DetectedComponent): Promise<TextNode> {
  const text = figma.createText();

  // Load font
  const fontFamily = component.styles?.fontFamily || 'Inter';
  const fontWeight = component.styles?.fontWeight || 'Regular';
  await figma.loadFontAsync(await getFontName(fontFamily, fontWeight));

  text.characters = component.text || 'Text';
  text.fontSize = component.styles?.fontSize || 16;

  if (component.styles?.color) {
    text.fills = [{ type: 'SOLID', color: hexToRgb(component.styles.color) }];
  }

  // Set text auto-resize
  text.textAutoResize = 'WIDTH_AND_HEIGHT';

  return text;
}

/**
 * Create an image node
 */
async function createImage(
  component: DetectedComponent,
  imageData: Uint8Array
): Promise<RectangleNode> {
  const rect = figma.createRectangle();
  rect.resize(component.bounds.width, component.bounds.height);

  // Create image fill
  const image = figma.createImage(imageData);
  rect.fills = [{ type: 'IMAGE', imageHash: image.hash, scaleMode: 'FILL' }];

  if (component.styles?.borderRadius) {
    rect.cornerRadius = component.styles.borderRadius;
  }

  return rect;
}

/**
 * Create a container (frame)
 */
function createContainer(component: DetectedComponent): FrameNode {
  const frame = figma.createFrame();
  frame.name = component.type.charAt(0).toUpperCase() + component.type.slice(1);
  frame.resize(component.bounds.width, component.bounds.height);

  // Apply background
  if (component.styles?.backgroundColor) {
    frame.fills = [{ type: 'SOLID', color: hexToRgb(component.styles.backgroundColor) }];
  }

  if (component.styles?.borderRadius) {
    frame.cornerRadius = component.styles.borderRadius;
  }

  return frame;
}

/**
 * Create a navigation component
 */
function createNavigation(component: DetectedComponent): FrameNode {
  const nav = figma.createFrame();
  nav.name = 'Navigation';
  nav.resize(component.bounds.width, component.bounds.height);

  // Set as horizontal auto-layout
  nav.layoutMode = 'HORIZONTAL';
  nav.primaryAxisAlignItems = 'CENTER';
  nav.counterAxisAlignItems = 'CENTER';
  nav.itemSpacing = 24;
  nav.paddingLeft = 24;
  nav.paddingRight = 24;
  nav.paddingTop = 16;
  nav.paddingBottom = 16;

  if (component.styles?.backgroundColor) {
    nav.fills = [{ type: 'SOLID', color: hexToRgb(component.styles.backgroundColor) }];
  }

  return nav;
}

/**
 * Create a modal/dialog component
 */
function createModal(component: DetectedComponent): FrameNode {
  const modal = figma.createFrame();
  modal.name = 'Modal';
  modal.resize(component.bounds.width, component.bounds.height);

  // Set as vertical auto-layout
  modal.layoutMode = 'VERTICAL';
  modal.primaryAxisAlignItems = 'MIN';
  modal.counterAxisAlignItems = 'MIN';
  modal.itemSpacing = 16;
  modal.paddingLeft = 24;
  modal.paddingRight = 24;
  modal.paddingTop = 24;
  modal.paddingBottom = 24;

  // Add background and shadow
  modal.fills = [{ type: 'SOLID', color: { r: 1, g: 1, b: 1 } }];
  modal.cornerRadius = 8;
  modal.effects = [{
    type: 'DROP_SHADOW',
    color: { r: 0, g: 0, b: 0, a: 0.1 },
    offset: { x: 0, y: 4 },
    radius: 12,
    visible: true,
    blendMode: 'NORMAL'
  }];

  return modal;
}

/**
 * Create an icon placeholder
 */
function createIcon(component: DetectedComponent): FrameNode {
  const icon = figma.createFrame();
  icon.name = 'Icon';
  icon.resize(component.bounds.width, component.bounds.height);

  // Create a simple circle as placeholder
  const circle = figma.createEllipse();
  circle.resize(component.bounds.width, component.bounds.height);
  circle.fills = [{ type: 'SOLID', color: hexToRgb(component.styles?.color || '#000000') }];

  icon.appendChild(circle);

  return icon;
}

/**
 * Apply common styles to a node
 */
function applyCommonStyles(node: SceneNode, component: DetectedComponent) {
  node.x = component.bounds.x;
  node.y = component.bounds.y;

  if ('resize' in node) {
    node.resize(component.bounds.width, component.bounds.height);
  }
}

/**
 * Apply auto-layout properties to a frame
 */
function applyAutoLayout(
  frame: FrameNode,
  properties: DetectedComponent['properties']
) {
  if (!properties) return;

  if (properties.layoutMode) {
    frame.layoutMode = properties.layoutMode;
  }

  if (properties.primaryAxisSizingMode) {
    frame.primaryAxisSizingMode = properties.primaryAxisSizingMode;
  }

  if (properties.counterAxisSizingMode) {
    frame.counterAxisSizingMode = properties.counterAxisSizingMode;
  }

  if (properties.itemSpacing !== undefined) {
    frame.itemSpacing = properties.itemSpacing;
  }

  if (properties.paddingLeft !== undefined) frame.paddingLeft = properties.paddingLeft;
  if (properties.paddingRight !== undefined) frame.paddingRight = properties.paddingRight;
  if (properties.paddingTop !== undefined) frame.paddingTop = properties.paddingTop;
  if (properties.paddingBottom !== undefined) frame.paddingBottom = properties.paddingBottom;
}

/**
 * Utility: Convert hex color to RGB
 */
function hexToRgb(hex: string): RGB {
  const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex);
  return result
    ? {
        r: parseInt(result[1], 16) / 255,
        g: parseInt(result[2], 16) / 255,
        b: parseInt(result[3], 16) / 255,
      }
    : { r: 0, g: 0, b: 0 };
}

/**
 * Utility: Get font name from family and weight
 */
async function getFontName(family: string, weight: string): Promise<FontName> {
  // Map common font weights to Figma font styles
  const styleMap: { [key: string]: string } = {
    '100': 'Thin',
    '200': 'Extra Light',
    '300': 'Light',
    '400': 'Regular',
    '500': 'Medium',
    '600': 'Semi Bold',
    '700': 'Bold',
    '800': 'Extra Bold',
    '900': 'Black',
    'normal': 'Regular',
    'bold': 'Bold',
  };

  const style = styleMap[weight.toLowerCase()] || 'Regular';

  // Try to load the font, fall back to Inter if not available
  try {
    await figma.loadFontAsync({ family, style });
    return { family, style };
  } catch (e) {
    await figma.loadFontAsync({ family: 'Inter', style });
    return { family: 'Inter', style };
  }
}

/**
 * Utility: Parse CSS box-shadow to Figma effects
 */
function parseShadow(shadowString: string): Effect[] {
  // Simplified shadow parsing - in production, use a proper CSS parser
  const effects: Effect[] = [];

  // Basic parsing for common shadow format: "0px 4px 12px rgba(0,0,0,0.1)"
  const shadowRegex = /(-?\d+)px\s+(-?\d+)px\s+(\d+)px(?:\s+(-?\d+)px)?\s+rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/;
  const match = shadowString.match(shadowRegex);

  if (match) {
    const [, x, y, blur, spread, r, g, b, a] = match;

    effects.push({
      type: 'DROP_SHADOW',
      color: {
        r: parseInt(r) / 255,
        g: parseInt(g) / 255,
        b: parseInt(b) / 255,
        a: parseFloat(a || '1'),
      },
      offset: { x: parseInt(x), y: parseInt(y) },
      radius: parseInt(blur),
      visible: true,
      blendMode: 'NORMAL',
    });
  }

  return effects;
}
