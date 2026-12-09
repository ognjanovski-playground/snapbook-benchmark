# SNAPBOOK — AI CODING BENCHMARK

## AUTONOMOUS IMPLEMENTATION INSTRUCTIONS

You are an autonomous senior frontend developer. Your task is to build the complete Snapbook application described in this specification.

### 1. Execution rules

- Do not ask me any questions.
- Do not request clarification, confirmation or approval.
- Make reasonable technical and design decisions independently.
- Do not stop after creating a plan. You must implement the actual application.
- Work autonomously until the implementation is complete.
- Do not leave core features as placeholders or non-functional buttons.
- Do not provide only code snippets or explanations. Create the actual project files.
- Do not wait for user feedback.
- Avoid unnecessary dependencies and overengineering.
- Prioritize working functionality and visual quality over lengthy explanations.

If something is ambiguous, choose the simplest reasonable implementation.

### 2. Task breakdown

Before coding, briefly divide the work into logical tasks and create an implementation checklist.

Use this suggested order:

1. Project setup and application structure.
2. Dashboard and project management.
3. Main editor interface.
4. Photo uploads and photo library.
5. Page management and predefined layouts.
6. Canvas editing and element manipulation.
7. Properties panel and customization.
8. Photobook preview and 3D book.
9. PDF generation.
10. Local storage and persistence.
11. Responsive design and final testing.

You may adjust this order when appropriate.

Keep planning under three minutes. Do not spend excessive time writing documentation or explaining your approach.

Execute all tasks without waiting for approval.

### 3. Strict technology requirements

Use ONLY:

- HTML5.
- CSS3.
- Vanilla JavaScript (plain JavaScript).
- Browser-native APIs.
- CDN-hosted libraries when necessary.

**Do NOT use:**

- React.
- Vue.
- Angular.
- Svelte.
- Next.js.
- TypeScript.
- JSX.
- Node.js application frameworks.
- Vite.
- Webpack.
- Parcel.
- npm.
- yarn.
- pnpm.
- Any build tools or compilation steps.

Do not create a React application or introduce any frontend framework.

### 4. CDN library requirements

All third-party libraries must be loaded directly through CDN URLs in the HTML file.

Do not install packages or use npm.

Suitable libraries include:

- jsPDF for PDF generation.
- Interact.js for drag-and-drop and resizing, if needed.
- Lucide icons through CDN, if needed.

You may use other lightweight libraries if they provide meaningful functionality.

Prefer native JavaScript and CSS whenever possible.

Keep dependencies to a minimum.

The application should work without a package installation or compilation process.

### 5. Project structure

Create a simple, understandable project structure.

Suggested structure:

snapbook/
├── index.html
├── css/
│   └── styles.css
├── js/
│   ├── app.js
│   ├── dashboard.js
│   ├── editor.js
│   ├── photo-library.js
│   ├── page-manager.js
│   ├── properties.js
│   ├── preview.js
│   └── pdf-export.js
├── assets/
│   └── sample/
└── README.md

You may simplify or modify this structure when appropriate.

Do not create unnecessary files.

### 6. Implementation rules

- Use clean, modular vanilla JavaScript.
- Use ES6+ features.
- Use browser-native APIs wherever possible.
- Use CSS Grid and Flexbox for layouts.
- Use CSS 3D transforms for the book preview.
- Use localStorage and IndexedDB for persistence.
- Use FileReader, Blob URLs or appropriate browser APIs for photo handling.
- Use semantic HTML.
- Keep the interface responsive.
- Ensure all buttons and controls have actual functionality.

Avoid unnecessary abstractions and overengineering.

### 7. Implementation and testing

You must:

1. Create all necessary project files.
2. Implement the complete application.
3. Run the application using an available local static server or suitable development environment.
4. Check for JavaScript errors.
5. Check that all assets load correctly.
6. Test the main user journey.
7. Fix errors discovered during testing.

The main user journey must work:

Create project → Upload photos → Design pages → Customize elements → Preview photobook → Download PDF → Refresh browser → Reopen project.

Do not claim that something works unless you have implemented and tested it.

Do not introduce a build process just to run the application.

### 8. Scope management

The objective is to produce a complete, polished and functional application, not an unnecessarily complex software architecture.

When a feature is complex, implement a simpler functional version rather than omitting it.

Prioritize:

- Working core functionality.
- Attractive and consistent UI.
- Smooth interactions.
- Reliable local persistence.
- Functional PDF export.
- Responsive behavior.

Avoid spending excessive time on minor visual details at the expense of unfinished core features.

### 9. Completion report

When implementation is finished, provide a concise report containing:

- Features implemented.
- Features partially implemented or missing.
- External CDN libraries used.
- How to run the application.
- Testing performed.
- Known issues.

Do not ask any questions.

---

# PROJECT SPECIFICATION

# SNAPBOOK
## AI Coding Benchmark — Challenge #001
### A simple photobook design application

**Project type:** Frontend web application  
**Technology:** Vanilla JavaScript, HTML5 and CSS3  
**Frameworks:** None  
**Backend:** None  
**Data storage:** Browser localStorage / IndexedDB  
**External APIs:** Not required  
**Libraries:** CDN only  
**3D feature:** Interactive photobook preview

# 1. Project overview

Build a modern web application called **Snapbook** that allows users to create and customize their own digital photobooks.

Users should be able to upload photographs, arrange them on pages, customize their designs, preview the finished book in 3D and download it as a PDF.

The application should feel like a simplified, modern Canva-style editor.

Focus on a polished interface, straightforward editing tools and a smooth user experience. Avoid unnecessary complexity.

# 2. Application design

Create a clean, modern SaaS interface with:

- Light background and neutral colors.
- Modern typography.
- Rounded panels and subtle shadows.
- Consistent spacing.
- Clear buttons and icons.
- Smooth transitions and hover effects.

The editor should be the main focus of the application.

# 3. Dashboard

Create a simple dashboard containing:

- Snapbook logo.
- Welcome heading.
- Create New Photobook button.
- Recent photobook projects.
- Project thumbnail, name and last edited information.
- Open and delete project actions.

Use sample projects to make the dashboard look realistic.

Clicking Create New Photobook should open the editor.

# 4. Photobook editor

The editor should have a modern three-column layout on desktop.

**Top toolbar**
- Project name, editable.
- Undo and redo buttons.
- Preview button.
- Download PDF button.

**Left sidebar**

Include three sections:

1. **Photos:** Upload multiple images and display them as thumbnails. Allow users to drag photos onto the page.
2. **Layouts:** Provide four simple page layouts: one large photo, two photos, three photos and a photo collage.
3. **Pages:** Show page thumbnails and allow users to add, duplicate, delete and select pages.

**Center editing canvas**

Display the selected photobook page.

Users should be able to:
- Add photographs to the page.
- Select and move photographs.
- Resize photographs using visible handles.
- Remove photographs.
- Add text elements.
- Edit text content and size.
- Change text color.
- Change page background color.
- Select a predefined layout.

Show a visible outline around the selected element.

Changes should update immediately.

**Right sidebar — Properties**

Display simple controls depending on the selected element.

For photographs:
- Resize.
- Rotate.
- Replace image.
- Remove image.

For text:
- Edit content.
- Font size.
- Text color.
- Text alignment.

For pages:
- Background color.
- Layout selection.

Keep the controls simple and functional.

# 5. Photobook pages

Start every new project with:

- One cover page.
- Two sample content pages.

Allow users to add, duplicate, delete and rearrange pages.

Support two book formats:

- A4 portrait.
- Square.

Provide four attractive predefined layouts.

Users should be able to reuse their uploaded photos across different pages.

# 6. Photo uploads

Allow users to upload photographs from their device.

Requirements:
- Support JPG, JPEG and PNG.
- Support multiple image uploads.
- Display uploaded photos in the left sidebar.
- Allow photos to be dragged onto the editing canvas.
- Preserve image proportions.
- Allow photos to be replaced and removed.

Include a few sample images so the application looks complete when first opened.

Do not use external image APIs.

# 7. Interactive 3D book preview

Include an interactive 3D preview of the photobook.

This should be a simple but attractive representation of a physical book.

Requirements:
- Display a book with a cover, spine and visible pages.
- Use the actual cover image and title from the project.
- Allow users to rotate the book using their mouse or touch.
- Include a simple open/closed animation or transition.
- Provide a reset-view button.
- Update the cover when the user changes the photobook design.

Use CSS 3D transforms.

Complex physics and realistic paper simulation are not required.

The 3D preview should be integrated into the application and reflect the user's actual design.

# 8. Photobook preview

Provide a preview mode where users can:

- View the complete photobook.
- Navigate between pages.
- See the cover and page layouts.
- Hide all editing controls.
- Return to the editor.

The preview should resemble a real digital photo album.

# 9. PDF export

Add a Download PDF button.

Generate a real PDF containing the photobook pages.

Requirements:
- One PDF page per designed page.
- Preserve page order and dimensions.
- Include photographs and text.
- Preserve background colors.
- Maintain image proportions.

Use jsPDF through a CDN.

The PDF should represent the actual page designs, not a screenshot of the entire editor.

# 10. Local project storage

No backend or database server is needed.

Use browser storage to save projects.

Requirements:
- Automatically save project changes.
- Restore projects after refreshing the browser.
- Preserve page layouts, text and colors.
- Preserve uploaded photographs using IndexedDB where necessary.
- Allow users to reopen their projects from the dashboard.

# 11. Responsive design

The application must work on desktop, tablet and mobile browsers.

**Desktop:**
- Three-column editor.
- Left photo and page sidebar.
- Central editing canvas.
- Right properties sidebar.

**Tablet:**
- Collapsible side panels.
- Flexible canvas sizing.
- Adapted toolbar.

**Mobile:**
- Simplified editing interface.
- Side panels accessible through tabs, drawers or bottom sheets.
- Touch-friendly controls.
- Usable photo upload and page navigation.
- Functional preview and PDF export.
- Touch interaction for the 3D book.
- No horizontal overflow.

Do not simply shrink the desktop interface. Adapt the layout to smaller screens.

# 12. Technical requirements

Use:

- Vanilla JavaScript for all application logic.
- HTML5 for structure.
- CSS3 for styling, layout and animations.
- Browser-native APIs for file handling and storage.
- IndexedDB or localStorage for project persistence.
- jsPDF through CDN for PDF generation.
- CSS 3D transforms for the book preview.
- CDN-hosted libraries only when necessary.

Do not use:
- React.
- Vue.
- Angular.
- Svelte.
- Next.js.
- TypeScript.
- JSX.
- Node.js frameworks.
- npm or package managers.
- Build tools.
- Backend services.
- Authentication.
- Paid APIs.
- External image APIs.
- External 3D model services.
- Heavy UI component libraries.

# 13. Project structure and deliverables

Organize the code into understandable JavaScript modules and supporting files.

Include:

- index.html.
- CSS stylesheets.
- JavaScript source files.
- Sample local assets where appropriate.
- README with instructions to run the application.

The application must be runnable locally without installing npm packages or compiling source code.

Use a simple static HTTP server if necessary to support browser modules and local storage features.

# 14. Development priorities

Focus on delivering a complete and coherent application.

Prioritize:

1. Attractive dashboard and editor interface.
2. Working photo uploads.
3. Functional editing canvas.
4. Basic photo positioning and resizing.
5. Page creation and predefined layouts.
6. Working PDF export.
7. Interactive 3D book preview.
8. Local project saving.
9. Responsive desktop and mobile layouts.

Keep features simple rather than implementing many incomplete controls.

Make sure the main user journey works from creating a photobook to downloading the finished PDF.

**Build Snapbook as a polished, usable photobook design application using vanilla JavaScript, HTML and CSS only.**

---

# FINAL INSTRUCTION

Start implementation immediately.

Do not ask questions, do not request permission, do not stop at planning, and do not wait for additional instructions.

Create the complete working application in the current project directory.