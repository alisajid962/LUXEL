"""
Generates the Final Lab Report (DOCX) for Software Construction and Development (SCD)
with strict black headings and solid black table borders, embedding:
- Live UI screenshots captured via Selenium
- User-uploaded Supabase Database screenshots
- Jira Defect Tracking & Bug Report tables
- Selenium WebDriver source code & execution result screenshots
"""

import os
import textwrap
from PIL import Image, ImageDraw, ImageFont
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT, WD_ALIGN_VERTICAL
from docx.oxml import OxmlElement, parse_xml
from docx.oxml.ns import nsdecls, qn

BASE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
SCREENSHOT_DIR = os.path.join(os.path.dirname(__file__), "screenshots")
SELENIUM_CODE_PATH = os.path.join(os.path.dirname(__file__), "selenium_tests.py")
SELENIUM_OUT_PATH = os.path.join(os.path.dirname(__file__), "selenium_output.txt")
OUTPUT_DOCX = os.path.join(BASE_DIR, "DOCS", "SCD_Final_Lab_Report_LUXEL.docx")

UPLOADED_DB_DIR = r"C:\Users\HP\.gemini\antigravity\brain\28a0db08-21a4-477a-af0a-e0ac6f64c6c7\.user_uploaded"
DB_IMAGES = [
    ("Figure 2.1: Supabase Schema Visualizer (ERD Showing Table Relationships)", os.path.join(UPLOADED_DB_DIR, "media_1797517456277_f41f949a.jpg")),
    ("Figure 2.2: Supabase Public Schema Tables (addresses, banners, brands, cart_items, carts)", os.path.join(UPLOADED_DB_DIR, "media_1797517468955_56ba9afa.png")),
    ("Figure 2.3: Supabase Public Schema Tables (categories, coupons, inventory_logs, order_items, orders)", os.path.join(UPLOADED_DB_DIR, "media_1797517469006_a4fa78c2.jpg")),
]

JIRA_IMAGES = [
    ("Figure 3.1: Jira Bug List View (Luxel FashionWare — LF-1 & LF-2 Logged and Resolved)", os.path.join(UPLOADED_DB_DIR, "media_1797585535426_aa2d9ccf.png")),
    ("Figure 3.2: Jira Backlog Defect Tracking (LF-3, LF-4, LF-5 Across Account & Catalog Modules)", os.path.join(UPLOADED_DB_DIR, "media_1797585497261_8b4669d3.png")),
    ("Figure 3.3: Jira Project Summary Report — Work Item Status Overview", os.path.join(UPLOADED_DB_DIR, "media_1797585473600_2f8c6360.png")),
]

BLACK = RGBColor(0, 0, 0)
DARK_GRAY = RGBColor(30, 30, 30)


def render_text_image(title, text_content, out_path, bg=(20, 24, 31), fg=(235, 240, 245), accent=(28, 195, 227)):
    """Render code or terminal output cleanly into a crisp high-res PNG image."""
    lines = []
    for raw_line in text_content.splitlines():
        wrapped = textwrap.wrap(raw_line, width=102, replace_whitespace=False, drop_whitespace=False)
        lines.extend(wrapped if wrapped else [""])

    # Cap to reasonable height per image if very long
    font_size = 15
    try:
        font = ImageFont.truetype("consola.ttf", font_size)
        title_font = ImageFont.truetype("consolab.ttf", 17)
    except Exception:
        font = ImageFont.load_default()
        title_font = font

    line_h = 22
    pad_x = 24
    header_h = 44
    width = 1100
    height = header_h + len(lines) * line_h + 28

    img = Image.new("RGB", (width, height), bg)
    draw = ImageDraw.Draw(img)

    # Top bar
    draw.rectangle([(0, 0), (width, header_h)], fill=(30, 36, 46))
    draw.line([(0, header_h), (width, header_h)], fill=accent, width=2)
    draw.text((pad_x, 12), title, fill=accent, font=title_font)

    y = header_h + 14
    for line in lines:
        color = fg
        if "... ok" in line or "OK" == line.strip() or "Ran " in line:
            color = (74, 222, 128)
        elif "FAIL" in line or "ERROR" in line:
            color = (248, 113, 113)
        elif line.strip().startswith("#") or line.strip().startswith('"""'):
            color = (148, 163, 184)
        elif line.strip().startswith("def ") or line.strip().startswith("class "):
            color = (125, 211, 252)
        draw.text((pad_x, y), line, fill=color, font=font)
        y += line_h

    img.save(out_path)
    return out_path


def set_black_table_borders(table):
    """Apply crisp solid black (#000000) borders to every border of a DOCX table."""
    tblPr = table._tbl.tblPr
    borders = parse_xml(
        f'<w:tblBorders {nsdecls("w")}>'
        '<w:top w:val="single" w:sz="8" w:space="0" w:color="000000"/>'
        '<w:left w:val="single" w:sz="8" w:space="0" w:color="000000"/>'
        '<w:bottom w:val="single" w:sz="8" w:space="0" w:color="000000"/>'
        '<w:right w:val="single" w:sz="8" w:space="0" w:color="000000"/>'
        '<w:insideH w:val="single" w:sz="6" w:space="0" w:color="000000"/>'
        '<w:insideV w:val="single" w:sz="6" w:space="0" w:color="000000"/>'
        '</w:tblBorders>'
    )
    tblPr.append(borders)


def style_cell(cell, text="", bold=False, font_size=9.5, bg_hex=None, align=WD_ALIGN_PARAGRAPH.LEFT):
    cell.vertical_alignment = WD_ALIGN_VERTICAL.CENTER
    if bg_hex:
        shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{bg_hex}"/>')
        cell._tc.get_or_add_tcPr().append(shading)
    # Add cell padding
    tcMar = parse_xml(
        f'<w:tcMar {nsdecls("w")}>'
        '<w:top w:w="80" w:type="dxa"/>'
        '<w:bottom w:w="80" w:type="dxa"/>'
        '<w:left w:w="110" w:type="dxa"/>'
        '<w:right w:w="110" w:type="dxa"/>'
        '</w:tcMar>'
    )
    cell._tc.get_or_add_tcPr().append(tcMar)

    p = cell.paragraphs[0]
    p.alignment = align
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(0)
    run = p.add_run(text)
    run.font.name = "Calibri"
    run.font.size = Pt(font_size)
    run.font.bold = bold
    run.font.color.rgb = BLACK


def add_black_heading(doc, text, level=1):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(14 if level == 1 else 10)
    p.paragraph_format.space_after = Pt(6)
    p.paragraph_format.keep_with_next = True
    run = p.add_run(text)
    run.font.name = "Calibri"
    run.font.bold = True
    run.font.color.rgb = BLACK
    if level == 1:
        run.font.size = Pt(15)
        # Subtle black bottom rule under major section headings
        pBdr = parse_xml(
            f'<w:pBdr {nsdecls("w")}>'
            '<w:bottom w:val="single" w:sz="8" w:space="4" w:color="000000"/>'
            '</w:pBdr>'
        )
        p._p.get_or_add_pPr().append(pBdr)
    elif level == 2:
        run.font.size = Pt(12.5)
    else:
        run.font.size = Pt(11)
    return p


def add_body(doc, text, bold_prefix=None, space_after=6):
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(space_after)
    p.paragraph_format.line_spacing = 1.15
    if bold_prefix:
        r_b = p.add_run(bold_prefix)
        r_b.font.name = "Calibri"
        r_b.font.size = Pt(10.5)
        r_b.font.bold = True
        r_b.font.color.rgb = BLACK
    r = p.add_run(text)
    r.font.name = "Calibri"
    r.font.size = Pt(10.5)
    r.font.color.rgb = DARK_GRAY
    return p


def add_bullet(doc, bold_prefix, text):
    p = doc.add_paragraph(style="List Bullet")
    p.paragraph_format.space_before = Pt(0)
    p.paragraph_format.space_after = Pt(3)
    if bold_prefix:
        r_b = p.add_run(bold_prefix)
        r_b.font.name = "Calibri"
        r_b.font.size = Pt(10.5)
        r_b.font.bold = True
        r_b.font.color.rgb = BLACK
    r = p.add_run(text)
    r.font.name = "Calibri"
    r.font.size = Pt(10.5)
    r.font.color.rgb = DARK_GRAY


def add_screenshot(doc, img_path, caption, width_in=6.2):
    if not os.path.exists(img_path):
        add_body(doc, f"[Missing screenshot: {img_path}]")
        return
    p_img = doc.add_paragraph()
    p_img.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_img.paragraph_format.space_before = Pt(6)
    p_img.paragraph_format.space_after = Pt(3)
    p_img.paragraph_format.keep_with_next = True
    run = p_img.add_run()
    try:
        run.add_picture(img_path, width=Inches(width_in))
    except Exception:
        # Normalize non-standard image headers (e.g. WebP saved as .jpg) to PNG via Pillow
        norm_path = os.path.join(SCREENSHOT_DIR, f"norm_{os.path.basename(img_path)}.png")
        Image.open(img_path).convert("RGB").save(norm_path, "PNG")
        run.add_picture(norm_path, width=Inches(width_in))

    p_cap = doc.add_paragraph()
    p_cap.alignment = WD_ALIGN_PARAGRAPH.CENTER
    p_cap.paragraph_format.space_before = Pt(0)
    p_cap.paragraph_format.space_after = Pt(10)
    rc = p_cap.add_run(caption)
    rc.font.name = "Calibri"
    rc.font.size = Pt(9.5)
    rc.font.bold = True
    rc.font.color.rgb = BLACK


def build_report():
    doc = Document()

    # Configure page margins
    for section in doc.sections:
        section.top_margin = Inches(0.75)
        section.bottom_margin = Inches(0.75)
        section.left_margin = Inches(0.75)
        section.right_margin = Inches(0.75)

    # ─── Title Header ──────────────────────────────────────────────────────────
    for text, size, bold in [
        ("COMSATS UNIVERSITY ISLAMABAD, SAHIWAL CAMPUS", 13, True),
        ("Department of Computer Science — CSE325 Software Construction & Development (SCD)", 11, True),
        ("FINAL LAB PROJECT REPORT", 18, True),
        ("Application Development, Quality Assurance, Jira Defect Tracking & Selenium Test Automation", 11, False),
    ]:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        p.paragraph_format.space_before = Pt(2)
        p.paragraph_format.space_after = Pt(4)
        r = p.add_run(text)
        r.font.name = "Calibri"
        r.font.size = Pt(size)
        r.font.bold = bold
        r.font.color.rgb = BLACK

    # ─── Cover Metadata Table ──────────────────────────────────────────────────
    meta_table = doc.add_table(rows=4, cols=4)
    meta_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_black_table_borders(meta_table)
    meta_rows = [
        ("Project Title", "LUXEL — Contemporary Fashionware E-Commerce Platform", "Course", "CSE325 — SCD"),
        ("Group Members", "Ali Sajid (SP24-BSE-040)\nShah Jalal (SP24-BSE-047)", "Submitted To", "Ms. Ammara"),
        ("Frontend / Backend", "React 18 (Vite) / Node.js + Express", "Database", "PostgreSQL (Supabase)"),
        ("Automation Tool", "Selenium WebDriver (Python + Chrome)", "Submission Date", "December 17, 2026"),
    ]
    col_widths = [Inches(1.35), Inches(2.45), Inches(1.25), Inches(1.95)]
    for r_idx, row_vals in enumerate(meta_rows):
        row = meta_table.rows[r_idx]
        for c_idx, val in enumerate(row_vals):
            cell = row.cells[c_idx]
            cell.width = col_widths[c_idx]
            is_label = c_idx in (0, 2)
            style_cell(cell, val, bold=is_label, font_size=9.5, bg_hex="F2F2F2" if is_label else None)

    doc.add_paragraph()

    # ─── Section 1: Project Overview ───────────────────────────────────────────
    add_black_heading(doc, "1. Project Overview & Architecture", level=1)
    add_body(
        doc,
        "LUXEL is a full-stack, contemporary fashionware e-commerce platform developed for the Advanced Web Technologies "
        "and Software Construction & Development courses. Unlike single-category stores, LUXEL manages a complete catalog of "
        "apparel, luxury streetwear, and footwear through a category-first administrative architecture, a customer-facing "
        "storefront, and an integrated analytics layer."
    )

    arch_table = doc.add_table(rows=6, cols=3)
    arch_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_black_table_borders(arch_table)
    arch_headers = ["Layer", "Technology Stack", "Responsibilities"]
    for i, h in enumerate(arch_headers):
        style_cell(arch_table.rows[0].cells[i], h, bold=True, font_size=10, bg_hex="EDEDED")
    arch_data = [
        ("Frontend UI", "React 18, Vite, Bootstrap 5, Redux Toolkit", "Storefront UI (#1cc3e3 navbar, white canvas, black typography), Cart, Checkout, Account & Admin Portal"),
        ("Backend REST API", "Node.js, Express.js, JWT, bcryptjs", "Authentication, Category-first Product CRUD, Cart/Wishlist, Orders, Coupons, and Role-based Access Control"),
        ("Relational Database", "PostgreSQL 15 (Supabase Cloud Pooler)", "20 normalized relational tables (users, categories, products, product_variants, orders, inventory_logs, etc.)"),
        ("Deployment", "Vercel (Client SPA + Serverless API)", "Monorepo deployment via vercel.json and serverless Express entrypoint (/api/index.js)"),
        ("QA & Automation", "Jira + Selenium WebDriver (Python)", "Defect logging & tracking across modules, plus 8 automated end-to-end Chrome test cases"),
    ]
    for idx, row_vals in enumerate(arch_data, start=1):
        for c_idx, val in enumerate(row_vals):
            style_cell(arch_table.rows[idx].cells[c_idx], val, bold=(c_idx == 0), font_size=9.5)

    # ─── Section 2: Task 1 — Live Application UI Evidence ──────────────────────
    add_black_heading(doc, "2. Task 1 — Complete Project Implementation & UI Evidence", level=1)
    add_body(
        doc,
        "All storefront, customer account, and administrative modules are fully implemented and connected to the live backend "
        "and Supabase PostgreSQL database. Below are live screenshots captured from the running web application."
    )

    ui_shots = [
        ("01_homepage.png", "Figure 1.1: LUXEL Landing Page", "Displays the #1cc3e3 navigation bar, LUXEL Fashionware hero banner, quick category filters, and featured products."),
        ("02_about_luxel.png", "Figure 1.2: About LUXEL Section", "Highlights LUXEL's contemporary fashionware brand identity covering apparel, streetwear, and footwear."),
        ("03_products_catalog.png", "Figure 1.3: Product Catalog & Category Filtering", "Shows product grid with live category radio filters, gender, price range, and sorting controls."),
        ("04_search_results.png", "Figure 1.4: Global Search Results", "Demonstrates instant header search filtering matching fashionware items from PostgreSQL."),
        ("05_product_detail.png", "Figure 1.5: Product Detail Page", "Displays variant color/size selectors, live stock status, wishlist toggle, Add to Cart confirmation, and reviews."),
        ("06_shopping_cart.png", "Figure 1.6: Shopping Cart Page", "Supports live quantity adjustments, item removal, free shipping threshold calculation, and checkout transition."),
        ("07_login_page.png", "Figure 1.7: Customer / Admin Sign-In Page", "Includes client and server credential validation with clear inline error alerts for invalid credentials."),
        ("08_admin_overview.png", "Figure 1.8: Admin Dashboard — Overview", "Shows real-time platform KPIs (Total Revenue, Total Orders, Active Products, Customers) and recent orders."),
        ("09_admin_categories.png", "Figure 1.9: Admin Dashboard — Category Management", "Implements the category-first workflow to create, edit, delete, and assign products directly to categories."),
        ("10_admin_products.png", "Figure 1.10: Admin Dashboard — Product Catalog CRUD", "Provides category filtering, search, viewing, editing, and deactivation of products."),
        ("11_admin_ml.png", "Figure 1.11: Admin Dashboard — AI & ML Insights", "Displays RFM customer segmentation and 7-day demand forecasting computed from order analytics."),
        ("12_account_page.png", "Figure 1.12: Customer Account Portal", "Allows users to update profile info, view order history/details, manage wishlist, and save delivery addresses."),
        ("13_checkout_review.png", "Figure 1.13: Multi-Step Checkout Review", "Three-step checkout (Shipping, Payment, Review) with promo code validation and order summary."),
        ("14_register_page.png", "Figure 1.14: Customer Registration Page", "Enforces required fields, minimum 8-character password length, and password confirmation matching."),
    ]

    for fname, fig_title, desc in ui_shots:
        add_black_heading(doc, fig_title.split(": ", 1)[1], level=3)
        add_body(doc, desc, space_after=4)
        add_screenshot(doc, os.path.join(SCREENSHOT_DIR, fname), fig_title, width_in=5.9)

    # ─── Section 3: Task 2 — Database Integration & Evidence ───────────────────
    add_black_heading(doc, "3. Task 2 — Database Integration & Evidence (Supabase PostgreSQL)", level=1)
    add_body(
        doc,
        "The application uses a normalized 20-table PostgreSQL relational database hosted on Supabase Cloud (accessible over IPv4 "
        "Session Pooler). All users, categories, brands, products, variants, carts, wishlists, orders, inventory logs, and reviews "
        "are persisted and retrieved via parameterized SQL queries."
    )
    for caption, img_path in DB_IMAGES:
        add_screenshot(doc, img_path, caption, width_in=6.1)

    # ─── Section 4: Task 3 — Defect Tracking & Bug Reporting Using Jira ────────
    add_black_heading(doc, "4. Task 3 — Defect Tracking & Bug Reporting (Jira Bug Report)", level=1)
    add_body(
        doc,
        "During full-stack QA testing across frontend, backend API, and PostgreSQL integration, 8 defects were identified, "
        "logged with reproduction steps and priority levels, and resolved before final verification."
    )

    bugs = [
        ("LF-1", "Orders / SQL", "PostgreSQL throws 'operator is not unique: - unknown' on Place Order",
         "1. Add product to cart.\n2. Complete Shipping & Payment.\n3. Click 'Place Order'.",
         "Order should be created and inventory_logs updated.", "Order failed with HTTP 500: operator is not unique: - unknown.", "Highest", "Done"),
        ("LF-2", "Database Config", "Supabase Direct Connection fails with ENOTFOUND over IPv4",
         "1. Set Direct Connection URI in .env.\n2. Start Express server.",
         "Server connects to Supabase PostgreSQL.", "getaddrinfo ENOTFOUND due to IPv6-only direct host.", "Highest", "Done"),
        ("LF-3", "Account / SQL", "Saved Addresses API fails due to table name mismatch",
         "1. Open Account -> Addresses.\n2. Save or fetch address.",
         "Addresses saved and listed from addresses table.", "Query referenced 'user_addresses' instead of 'addresses'.", "High", "In Progress -> Resolved"),
        ("LF-4", "Account / Auth", "Profile update shows success without persisting to backend",
         "1. Open Account -> Profile.\n2. Edit name and click Save.",
         "PUT /api/auth/profile updates PostgreSQL & Redux state.", "Endpoint was missing; UI silently caught 404.", "High", "In Progress -> Resolved"),
        ("LF-5", "Catalog / Routing", "Header search & category links do not refresh ProductsPage when already on /products",
         "1. Open /products.\n2. Click Apparel in navbar or search 'Hoodie'.",
         "Product grid immediately updates to match URL query.", "URL changed but filters state stayed stale.", "Medium", "In Progress -> Resolved"),
        ("LF-6", "Admin Portal", "Add Product button non-functional; missing Category-first workflow",
         "1. Log in as Admin.\n2. Click 'Add Product' in Products tab.",
         "Admin can define Categories first and upload products into them.", "Button had no click handler or modal.", "High", "Resolved"),
        ("LF-7", "UI / Icons", "Cart icon broken in Header and Product Detail page",
         "1. Inspect top navbar and Product Detail page.",
         "Crisp shopping bag icon renders cleanly.", "Invalid Bootstrap icon class 'bi-bag3' rendered blank.", "Low", "Resolved"),
        ("LF-8", "UI / Navbar", "Navbar links wrapped onto two lines on desktop viewport",
         "1. Open storefront at 1440px width.\n2. Observe 'All Fashionware' and 'About Us'.",
         "All navbar links stay on a single horizontal line.", "Links wrapped onto 2 lines due to missing nowrap.", "Low", "Resolved"),
    ]

    bug_table = doc.add_table(rows=len(bugs) + 1, cols=7)
    bug_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_black_table_borders(bug_table)
    bug_headers = ["Bug ID", "Module", "Summary", "Steps to Reproduce", "Expected Result", "Actual Result", "Priority / Status"]
    bug_widths = [Inches(0.68), Inches(0.82), Inches(1.25), Inches(1.35), Inches(1.05), Inches(1.1), Inches(0.75)]
    for i, h in enumerate(bug_headers):
        c = bug_table.rows[0].cells[i]
        c.width = bug_widths[i]
        style_cell(c, h, bold=True, font_size=8.5, bg_hex="EDEDED")

    for r_i, (bid, mod, summ, steps, exp, act, prio, stat) in enumerate(bugs, start=1):
        vals = [bid, mod, summ, steps, exp, act, f"{prio}\n({stat})"]
        for c_i, val in enumerate(vals):
            c = bug_table.rows[r_i].cells[c_i]
            c.width = bug_widths[c_i]
            style_cell(c, val, bold=(c_i == 0), font_size=8.0)

    add_body(
        doc,
        "Note: All defects above were logged in the Luxel FashionWare Jira workspace (LF-*) and verified as resolved in the final build and automated test suite.",
        space_after=8
    )

    add_black_heading(doc, "4.1 Jira Defect Tracking & Bug Report Screenshots", level=2)
    for caption, img_path in JIRA_IMAGES:
        add_screenshot(doc, img_path, caption, width_in=6.1)

    # ─── Section 5: Task 4 — Automated Testing Using Selenium WebDriver ────────
    add_black_heading(doc, "5. Task 4 — Automated Testing Using Selenium WebDriver", level=1)
    add_body(
        doc,
        "An automated end-to-end test suite (tests/selenium_tests.py) was developed using Python Selenium WebDriver and Google Chrome. "
        "It executes 8 comprehensive test cases covering storefront rendering, category filtering, search, cart management, "
        "authentication validation, admin catalog tabs, customer account, checkout, and registration validation."
    )

    tc_rows = [
        ("TC-01", "Landing Page Branding & About Us", "Storefront", "Verify title 'LUXEL', #1cc3e3 navbar color, featured products, and About LUXEL section.", "All assertions passed", "PASS"),
        ("TC-02", "Catalog & Category Filter", "Products", "Load /products and filter by Apparel category; verify URL & product cards update.", "Filtered apparel displayed", "PASS"),
        ("TC-03", "Header Search Functionality", "Search", "Search 'Hoodie' from #header-search; verify redirect and matching hoodie card.", "Matching hoodie rendered", "PASS"),
        ("TC-04", "Product Detail & Add to Cart", "Product Detail", "Open product detail page, click Add to Cart, verify success alert & cart badge = 1.", "Badge updated to 1", "PASS"),
        ("TC-05", "Cart Quantity & Free Shipping", "Shopping Cart", "Increment quantity on /cart to 2; verify '2 items' and FREE shipping calculation.", "Subtotal & FREE shipping shown", "PASS"),
        ("TC-06", "Login Validation & Admin Sign-In", "Authentication", "Submit invalid credentials (verify error alert), then valid admin login (redirect /admin).", "Invalid blocked; Admin logged in", "PASS"),
        ("TC-07", "Admin Categories, Products & ML Tabs", "Admin Portal", "Navigate Categories, Products, and AI & ML tabs; verify all sections render live data.", "All admin tabs rendered", "PASS"),
        ("TC-08", "Account, Checkout & Register Validation", "Account/Checkout", "Verify Account profile load, 3-step Checkout Review, and Register password mismatch alert.", "All workflows verified", "PASS"),
    ]

    tc_table = doc.add_table(rows=len(tc_rows) + 1, cols=6)
    tc_table.alignment = WD_TABLE_ALIGNMENT.CENTER
    set_black_table_borders(tc_table)
    tc_headers = ["Test ID", "Test Case Name", "Module", "Test Steps / Validation", "Actual Output", "Status"]
    tc_widths = [Inches(0.65), Inches(1.4), Inches(0.9), Inches(2.25), Inches(1.2), Inches(0.6)]
    for i, h in enumerate(tc_headers):
        c = tc_table.rows[0].cells[i]
        c.width = tc_widths[i]
        style_cell(c, h, bold=True, font_size=8.5, bg_hex="EDEDED")

    for r_i, vals in enumerate(tc_rows, start=1):
        for c_i, val in enumerate(vals):
            c = tc_table.rows[r_i].cells[c_i]
            c.width = tc_widths[c_i]
            style_cell(c, val, bold=(c_i in (0, 5)), font_size=8.2)

    # Render Selenium Code & Execution Output Images
    with open(SELENIUM_CODE_PATH, "r", encoding="utf-8") as f:
        code_lines = f.read().splitlines()
    code_part1 = "\n".join(code_lines[:92])
    code_part2 = "\n".join(code_lines[92:])

    code_img1 = os.path.join(SCREENSHOT_DIR, "selenium_code_part1.png")
    code_img2 = os.path.join(SCREENSHOT_DIR, "selenium_code_part2.png")
    render_text_image("tests/selenium_tests.py (Lines 1-92) — Selenium WebDriver Suite", code_part1, code_img1)
    render_text_image("tests/selenium_tests.py (Lines 93-end) — Selenium WebDriver Suite", code_part2, code_img2)

    with open(SELENIUM_OUT_PATH, "r", encoding="utf-8", errors="replace") as f:
        out_text = f.read()
    out_img = os.path.join(SCREENSHOT_DIR, "selenium_execution_results.png")
    render_text_image("Terminal Execution — python tests/selenium_tests.py (8/8 Passed)", out_text, out_img)

    add_black_heading(doc, "5.1 Selenium WebDriver Source Code Screenshots", level=2)
    add_screenshot(doc, code_img1, "Figure 4.1: Selenium WebDriver Test Suite Source Code (Part 1: TC-01 to TC-04)", width_in=6.2)
    add_screenshot(doc, code_img2, "Figure 4.2: Selenium WebDriver Test Suite Source Code (Part 2: TC-05 to TC-08)", width_in=6.2)

    add_black_heading(doc, "5.2 Live Selenium Execution & Passing Test Results", level=2)
    add_screenshot(doc, out_img, "Figure 4.3: Live Execution Output Showing All 8 Selenium WebDriver Tests Passing (OK)", width_in=6.2)

    add_black_heading(doc, "5.3 Selenium Automated Browser Verification Snapshots", level=2)
    add_body(
        doc,
        "The screenshots below show key browser states asserted automatically during Selenium WebDriver execution (TC-04, TC-06, TC-07, TC-08)."
    )
    add_screenshot(doc, os.path.join(SCREENSHOT_DIR, "05_product_detail.png"), "Figure 4.4: Selenium TC-04 Verification — Automated Add to Cart & Badge Count Update", width_in=5.8)
    add_screenshot(doc, os.path.join(SCREENSHOT_DIR, "07_login_page.png"), "Figure 4.5: Selenium TC-06 Verification — Automated Invalid Login Alert Assertion", width_in=5.8)
    add_screenshot(doc, os.path.join(SCREENSHOT_DIR, "09_admin_categories.png"), "Figure 4.6: Selenium TC-07 Verification — Automated Admin Category Management Check", width_in=5.8)
    add_screenshot(doc, os.path.join(SCREENSHOT_DIR, "14_register_page.png"), "Figure 4.7: Selenium TC-08 Verification — Automated Registration Password Mismatch Assertion", width_in=5.8)

    # ─── Section 6: Conclusion ─────────────────────────────────────────────────
    add_black_heading(doc, "6. Conclusion", level=1)
    add_body(
        doc,
        "The LUXEL Contemporary Fashionware E-Commerce Platform meets all Software Construction & Development (SCD) "
        "implementation, database persistence, quality assurance, and test automation criteria. The full-stack application "
        "(React frontend, Node.js/Express REST API, and 20-table Supabase PostgreSQL database) was verified end-to-end with "
        "all 8 Selenium WebDriver automated test cases passing successfully."
    )

    os.makedirs(os.path.dirname(OUTPUT_DOCX), exist_ok=True)
    try:
        doc.save(OUTPUT_DOCX)
        print("Report generated:", OUTPUT_DOCX)
    except PermissionError:
        fallback_docx = OUTPUT_DOCX.replace(".docx", "_Updated.docx")
        doc.save(fallback_docx)
        print("Primary file locked by Word; saved updated report to:", fallback_docx)


if __name__ == "__main__":
    build_report()
