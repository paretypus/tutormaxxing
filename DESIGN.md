---
name: SHINE Tutoring
description: Sky ground operations UI with Plus Jakarta Sans, royal headings, slate body, tighter cards, and a yellow board for the current task.
colors:
  royal: "#0754a5"
  royal-dark: "#054482"
  yellow: "#ffdf59"
  sky: "#c6e8fa"
  ink: "#171717"
  slate: "#3d5160"
  mist: "#eef6fb"
  paper: "#ffffff"
  line: "rgba(7, 84, 165, 0.12)"
  error: "#9b2c2c"
  error-bg: "#fdecec"
  success: "#1d6b3c"
  success-bg: "#e7f6ee"
typography:
  display:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "2rem"
    fontWeight: 700
    lineHeight: 1.15
    letterSpacing: "-0.03em"
  headline:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "1.55rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.03em"
  title:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "1rem"
    fontWeight: 700
    lineHeight: 1.3
  body:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "1rem"
    fontWeight: 400
    lineHeight: 1.45
  label:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "0.86rem"
    fontWeight: 700
    lineHeight: 1.3
  caption:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "0.92rem"
    fontWeight: 400
    lineHeight: 1.4
  nav:
    fontFamily: "Plus Jakarta Sans, sans-serif"
    fontSize: "0.86rem"
    fontWeight: 400
    lineHeight: 1.2
rounded:
  input: "10px"
  nav: "10px"
  card: "12px"
  board: "14px"
  sidebar: "16px"
  login-input: "16px"
  login-panel: "18px"
  pill: "999px"
spacing:
  xs: "8px"
  sm: "12px"
  md: "14px"
  lg: "16px"
components:
  button-primary:
    backgroundColor: "{colors.royal}"
    textColor: "{colors.paper}"
    rounded: "{rounded.pill}"
    padding: "10px 18px"
    height: "44px"
  button-soft:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.royal}"
    rounded: "{rounded.pill}"
    padding: "10px 18px"
    height: "44px"
  card:
    backgroundColor: "{colors.paper}"
    textColor: "{colors.ink}"
    rounded: "{rounded.card}"
    padding: "12px 14px"
  feature-card:
    backgroundColor: "{colors.yellow}"
    textColor: "{colors.ink}"
    rounded: "{rounded.board}"
    padding: "14px"
  input:
    backgroundColor: "{colors.mist}"
    textColor: "{colors.ink}"
    rounded: "{rounded.input}"
    padding: "10px 12px"
    height: "44px"
---

# Design System: SHINE Tutoring

## Overview

**Creative North Star: "Sky Ground"**

Signed-in SHINE Tutoring is a compact operations app. The page sits on mist. White cards hold lists and forms. Royal is used for titles, the current nav item, and the main action. Yellow is reserved for the current session or the one item that needs a decision.

Sign-in keeps its current look. The signed-in screens follow the reviewed Sky ground mockups.

**Key Characteristics:**

- Plus Jakarta Sans on signed-in screens
- Royal headings and slate body text
- Tighter 10px to 16px corners, with pills kept for buttons and the phone bar
- Full-width mist form fields with a royal hairline
- Home in the nav, with a readable More sheet on phone

## Colors

- **Royal** (`#0754a5`): Primary buttons and links.
- **Royal Dark** (`#054482`): Page titles, brand, current nav, status labels.
- **Session Yellow** (`#ffdf59`): Current session or decision board.
- **Sky** (`#c6e8fa`): Current nav item and progress track.
- **Ink** (`#171717`): Row titles, names, field labels, yellow-board text.
- **Slate** (`#3d5160`): Help text, meta, signed-in name.
- **Mist** (`#eef6fb`): Page ground and field fill.
- **Paper** (`#ffffff`): Cards, sidebar, phone bar, More sheet.

**The Yellow Means Now Rule.** Yellow marks the current session or the one thing that needs attention.

## Typography

Signed-in screens use Plus Jakarta Sans. Page titles are 1.55rem royal. Help text is 0.92rem slate. Row titles are 1rem ink. Meta and status labels are 0.86rem.

## Layout

Phone padding is 14px. Desktop uses a 248px white sidebar. Cards stack with 12px gaps. The phone bar floats above the bottom edge, and the More sheet sits above it with a clear gap.

## Elevation

Signed-in cards sit flat on mist. The phone bar and More sheet keep a light lift so they separate from the page.

## Components

### Buttons

Primary actions are royal pills. Secondary actions are white pills with royal text and a hairline.

### Cards

Lists and forms sit in white 12px cards. Inner groups use a mist inset.

### Inputs

Labels sit above full-width 44px fields with 10px corners, mist fill, and a royal hairline.

### Navigation

Desktop uses a white sidebar with icons. Phone uses a white capsule bar. More opens a white sheet with large labeled rows.

### Attendance summary

The term card shows the term, On track or Below requirement, attended count, target, progress bar, and a short status line.

## Do's and Don'ts

### Do:

- **Do** use Plus Jakarta Sans on sign-in and signed-in screens.
- **Do** keep sign-in on the Sky ground layout: brand, heading, help, then the white form panel.
- **Do** put the next session or waiting decision on the yellow board.
- **Do** keep the sidebar on desktop and the floating bar on phone.

### Don't:

- **Don't** use yellow as a page background or second primary button.
- **Don't** hide admin tasks behind More on a computer.
- **Don't** put form fields inside the yellow board.
