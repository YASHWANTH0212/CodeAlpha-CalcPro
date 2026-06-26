# CalcPro – Modern Responsive Calculator

CalcPro is a premium, fully responsive standard and scientific calculator application built using pure **HTML5**, **CSS3**, and **Vanilla JavaScript** (no external framework dependencies). 

Designed with modern UI aesthetics in mind, CalcPro features a sleek glassmorphism interface, custom animations, active haptic and audio feedback toggles, and calculation logs synced to the browser's local storage. This application is suitable for a professional frontend portfolio and serves as a submission for the CodeAlpha Frontend Web Development Internship.

---

## 🌟 Key Features

### 📐 Calculation Modes
*   **Standard Mode**: Handles basic arithmetic operations (`+`, `−`, `×`, `÷`), decimal support, percentage computation, and negation toggle (`±`).
*   **Scientific Mode**: Tap the **SCI** button to toggle a sliding drawer containing advanced operations:
    *   Square Root (`√`)
    *   Power (`x^y`)
    *   Square (`x²`)
    *   Reciprocal (`1/x`)
    *   Modulus (`Mod`)

### 🧠 Memory Functions
Includes a memory register panel at the top of the grid:
*   **MC** (Memory Clear): Resets the memory to 0.
*   **MR** (Memory Recall): Recalls the stored value back to the display.
*   **M+** (Memory Add): Adds the current displayed value to memory.
*   **M-** (Memory Subtract): Subtracts the current displayed value from memory.
*   *Note: An active indicator (`M`) lights up on the display when the memory register is non-empty.*

### 🎨 Visual & Audio Sensory Feedback
*   **Dynamic Dark/Light Themes**: Smooth transitions on switching themes. Persists state via local storage.
*   **Web Audio Dynamic Click Synthesis**: Uses the browser's native **Web Audio API** to generate tactile click sounds when tapping buttons. Saves preference.
*   **Touch Haptic Feedback**: Emits a brief vibration pulse for supporting touch devices on button presses. Saves preference.
*   **Glassmorphism Theme UI**: High-end styling with micro-interactions, responsive flex-and-grid alignments, card hover 3D tilt effects, ripple waves on clicks, and soft display blurs.

### 🕒 History Log Management
*   Automatically stores calculations locally.
*   View, copy, or reload calculations back into the workspace from the history drawer.
*   **Text File Export**: Download the entire log history as a formatted `.txt` file.
*   **Clean Slate**: Clear all stored calculations easily.

### ⌨️ Comprehensive Keyboard Support
Operate the calculator entirely through keyboard hotkeys, complete with visual key-press highlights on the screen.

---

## ⌨️ Keyboard Shortcuts Reference

| Keyboard Key | Calculator Button | Description |
| :--- | :--- | :--- |
| `0` – `9` | `0` – `9` | Inputs numbers |
| `.` | `.` | Inputs decimal separator |
| `+` | `+` | Set operator: Addition |
| `-` | `−` | Set operator: Subtraction |
| `*` | `×` | Set operator: Multiplication |
| `/` | `÷` | Set operator: Division |
| `%` | `%` | Instantly computes percentage |
| `Enter` or `=` | `=` | Evaluates expression |
| `Backspace` | `<i class="fa-solid fa-delete-left"></i>` | Deletes last digit |
| `Escape` | `AC` | Clears current calculation workspace |
| `s` / `S` | `√` | Square root (Scientific Panel open) |
| `^` | `x^y` | Power function (Scientific Panel open) |
| `q` / `Q` | `x²` | Squares current value (Scientific Panel open) |
| `r` / `R` | `1/x` | Reciprocal calculation (Scientific Panel open) |

---

## 📂 Project Structure

```text
CalcPro/
├── index.html   # Main semantic HTML structure
├── style.css    # Clean CSS3 design system, responsive breakpoints, & transitions
├── script.js     # Evaluator algorithm (Shunting-Yard), sensory feedback, & event controllers
└── README.md    # Product documentation
```

---

## 🚀 How to Run Locally

CalcPro is fully portable and requires no compilation or build setups:
1.  Clone or download this project folder.
2.  Open [index.html](file:///c:/Users/yashwanth/OneDrive/Documents/calpro/index.html) directly in any modern web browser (Google Chrome, Firefox, Microsoft Edge, Safari, Brave, Opera).
3.  Alternatively, serve it with a local server like **VS Code Live Server** or python's simple server:
    ```bash
    python -m http.server 8000
    ```
    Then visit `http://localhost:8000` in your browser.

---

## 🛡️ Expression Parsing Safety

CalcPro features a secure, dedicated math tokenization and evaluator engine based on the **Shunting-Yard Algorithm**. It reads calculations sequentially to preserve standard operator mathematical priority (BODMAS), completely avoiding risky JavaScript `eval()` executions. This protects the environment from scripting injection vulnerabilities.
