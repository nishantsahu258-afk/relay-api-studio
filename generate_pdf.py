import os
from reportlab.lib.pagesizes import A4
from reportlab.lib import colors
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import (
    SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, HRFlowable
)
from reportlab.lib.enums import TA_LEFT

OUTPUT_DIR = r"C:\Users\nisha\.gemini\antigravity\scratch\api-mocking-webhook-studio"
os.makedirs(OUTPUT_DIR, exist_ok=True)
PDF_PATH = os.path.join(OUTPUT_DIR, "API_Mocking_Webhook_Testing_Studio_Design.pdf")

def build_pdf():
    doc = SimpleDocTemplate(
        PDF_PATH,
        pagesize=A4,
        rightMargin=20*mm,
        leftMargin=20*mm,
        topMargin=20*mm,
        bottomMargin=20*mm,
        title="Postman-like API, Mocking & Webhook Studio - Final Development Blueprint",
        author="Antigravity AI"
    )

    styles = getSampleStyleSheet()
    
    title_style = ParagraphStyle(
        'CustomTitle',
        parent=styles['Title'],
        fontSize=21,
        leading=27,
        textColor=colors.HexColor("#0F172A"),
        spaceAfter=6,
        alignment=TA_LEFT
    )
    subtitle_style = ParagraphStyle(
        'CustomSubtitle',
        parent=styles['Normal'],
        fontSize=11,
        leading=15,
        textColor=colors.HexColor("#475569"),
        spaceAfter=16
    )
    h1_style = ParagraphStyle(
        'CustomH1',
        parent=styles['Heading1'],
        fontSize=15,
        leading=20,
        textColor=colors.HexColor("#1E40AF"),
        spaceBefore=14,
        spaceAfter=6,
        keepWithNext=True
    )
    h2_style = ParagraphStyle(
        'CustomH2',
        parent=styles['Heading2'],
        fontSize=12,
        leading=16,
        textColor=colors.HexColor("#0F172A"),
        spaceBefore=10,
        spaceAfter=4,
        keepWithNext=True
    )
    body_style = ParagraphStyle(
        'CustomBody',
        parent=styles['Normal'],
        fontSize=10,
        leading=14.5,
        textColor=colors.HexColor("#334155"),
        spaceAfter=6
    )
    bullet_style = ParagraphStyle(
        'CustomBullet',
        parent=body_style,
        leftIndent=15,
        bulletIndent=5,
        spaceAfter=4
    )
    code_style = ParagraphStyle(
        'CustomCode',
        parent=styles['Code'],
        fontSize=8.5,
        leading=12,
        textColor=colors.HexColor("#0F172A"),
        backColor=colors.HexColor("#F1F5F9"),
        borderColor=colors.HexColor("#CBD5E1"),
        borderWidth=0.5,
        borderPadding=6,
        spaceBefore=4,
        spaceAfter=8
    )

    story = []

    # Header
    story.append(Paragraph("Postman-like API, Mocking & Webhook Studio", title_style))
    story.append(Paragraph("Finalised Development Blueprint: Next.js + Express + MongoDB + SSE", subtitle_style))
    story.append(HRFlowable(width="100%", thickness=1.5, color=colors.HexColor("#1E40AF"), spaceAfter=14))

    # 1. Project Overview
    story.append(Paragraph("1. Project Overview & Core Vision", h1_style))
    story.append(Paragraph(
        "A full-featured, <b>Postman-like Developer Studio</b> combined with a real-time <b>API Mocking & Webhook Testing Engine</b>. Users log in, create persistent Workspaces, organize APIs into Collections and Folders, manage Environments, send live HTTP requests, and spin up instant Mock/Webhook endpoints (<i>/api/mock/:endpointId</i>) with real-time SSE log streaming.",
        body_style
    ))
    story.append(Paragraph("• <b>Postman-like API Client:</b> Send GET, POST, PUT, DELETE, PATCH requests with Params, Headers, Auth, Body, and <i>{{variable}}</i> resolution. Save requests into Collections & Folders.", bullet_style))
    story.append(Paragraph("• <b>Persistent Workspaces:</b> All Workspaces, Environments, Collections, Folders, and Requests are stored in MongoDB. On next login, users resume exactly where they left off.", bullet_style))
    story.append(Paragraph("• <b>Webhook & Mock Studio:</b> Generate instant endpoints, stream incoming requests live via SSE, and configure conditional mock rules (e.g., 429/500 with 2000ms delay).", bullet_style))

    # 2. User Journey
    story.append(Paragraph("2. End-to-End User Journey", h1_style))
    story.append(Paragraph("1. <b>Login / Signup:</b> User authenticates via JWT-based login/signup.", bullet_style))
    story.append(Paragraph("2. <b>Workspace Management:</b> User creates a new Workspace or selects an existing saved Workspace.", bullet_style))
    story.append(Paragraph("3. <b>Collections, Folders & Environments:</b> Inside the workspace, user creates Collections, nested Folders, and Environments (Dev/Staging/Prod).", bullet_style))
    story.append(Paragraph("4. <b>API Testing & Saving:</b> User builds a request, clicks <b>Send</b> (executed via Express Proxy to avoid CORS), inspects Status/Latency/JSON Tree, and clicks <b>Save</b>.", bullet_style))
    story.append(Paragraph("5. <b>Webhook & Mock Testing:</b> User opens the Webhooks/Mocks tab, copies <i>/api/mock/:endpointId</i>, sets custom rules, and watches live incoming traffic via SSE.", bullet_style))

    # 3. System Design & Architecture
    story.append(Paragraph("3. System Design & Overall Architecture", h1_style))
    story.append(Paragraph(
        "1. <b>Frontend (Next.js App Router + TypeScript + Tailwind CSS):</b><br/>"
        "   - <i>/login</i>, <i>/signup</i>: Authentication pages.<br/>"
        "   - <i>/workspace/[id]</i>: Main 3-pane Postman-like Workbench (Collections Tree, Request/Response Tabs, Environment Selector, Webhook SSE Inspector, Latency Charts).<br/>"
        "2. <b>Backend (Node.js + Express.js):</b><br/>"
        "   - <b>Auth & CRUD APIs (/api/auth, /api/workspaces, /api/collections, /api/requests, /api/environments):</b> Manages user data.<br/>"
        "   - <b>API Proxy Runner (/api/proxy):</b> Executes outgoing HTTP requests server-side to bypass browser CORS and measure exact latency.<br/>"
        "   - <b>Dynamic Mock & Webhook Router (/api/mock/:endpointId):</b> Evaluates custom rules, applies artificial delay, logs to MongoDB, and pushes to SSE (<i>/api/stream/:endpointId</i>).<br/>"
        "   - <b>Rate Limiter Middleware:</b> Protects public mock endpoints from abuse.<br/>"
        "3. <b>Database (MongoDB + Mongoose):</b><br/>"
        "   - Stores Users, Workspaces, Environments, Collections, Folders, ApiRequests, MockEndpoints, and RequestLogs (with <b>24h TTL Index</b>).",
        code_style
    ))

    cell_style = ParagraphStyle(
        'TableCell',
        parent=styles['Normal'],
        fontSize=9,
        leading=12.5,
        textColor=colors.HexColor("#334155")
    )
    header_cell_style = ParagraphStyle(
        'TableHeaderCell',
        parent=styles['Normal'],
        fontSize=9.5,
        leading=12.5,
        fontName='Helvetica-Bold',
        textColor=colors.white
    )

    # 4. UI/UX Design & All Screens
    story.append(Paragraph("4. UI/UX Design & All Screens", h1_style))
    screens_raw = [
        ["Screen / View", "Purpose & Key Components"],
        ["1. Login & Signup", "JWT-based authentication with Email/Password and Demo Login."],
        ["2. Workspace Switcher", "Create, rename, or switch between persistent Workspaces."],
        ["3. Postman Workbench", "Left: Collections & Folders tree. Top-Right: Environment Selector. Center: Request Tabs (Method, URL, Params, Headers, Body, Send/Save). Bottom: Response Viewer (Status, Time, JSON Tree)."],
        ["4. Environment Manager", "Manage Key-Value variables (e.g., {{base_url}}, {{token}}) with Secret masking."],
        ["5. Webhook & Mock Studio", "Generate /api/mock/:endpointId, configure Mock Rules (Header -> 429/500 + delay), and watch live SSE incoming requests."],
        ["6. Latency & Traffic Charts", "Recharts visualizations for response times (ms) and status code distribution."]
    ]
    screens_data = [
        [Paragraph(row[0], header_cell_style if i == 0 else cell_style), Paragraph(row[1], header_cell_style if i == 0 else cell_style)]
        for i, row in enumerate(screens_raw)
    ]
    t = Table(screens_data, colWidths=[145, 325])
    t.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#1E40AF")),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 9),
        ('BACKGROUND', (0, 1), (-1, -1), colors.HexColor("#F8FAFC")),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('PADDING', (0, 0), (-1, -1), 6),
    ]))
    story.append(t)
    story.append(Spacer(1, 8))

    # 5. Technology Stack
    story.append(Paragraph("5. Finalised Technology Stack", h1_style))
    tech_raw = [
        ["Layer", "Technology", "Role in Project"],
        ["Frontend", "Next.js (App Router) + TypeScript + Tailwind CSS", "SSR/CSR routing, Postman-style UI, Collection Tree, JSON Tree Viewer, Charts."],
        ["Backend", "Node.js + Express.js", "Auth, Workspace/Collection CRUD, API Proxy Runner, Dynamic Mock Router, Rate Limiting."],
        ["Database", "MongoDB + Mongoose", "Persistent Workspaces/Collections/Folders + 24h TTL Indexes for Webhook Logs."],
        ["Real-Time", "Server-Sent Events (SSE)", "Live streaming of incoming webhook requests to the dashboard."]
    ]
    tech_data = [
        [Paragraph(c, header_cell_style if i == 0 else cell_style) for c in row]
        for i, row in enumerate(tech_raw)
    ]
    t2 = Table(tech_data, colWidths=[85, 175, 210])
    t2.setStyle(TableStyle([
        ('BACKGROUND', (0, 0), (-1, 0), colors.HexColor("#0F172A")),
        ('TEXTCOLOR', (0, 0), (-1, 0), colors.white),
        ('FONTNAME', (0, 0), (-1, 0), 'Helvetica-Bold'),
        ('FONTSIZE', (0, 0), (-1, -1), 9),
        ('BACKGROUND', (0, 1), (-1, -1), colors.HexColor("#F8FAFC")),
        ('GRID', (0, 0), (-1, -1), 0.5, colors.HexColor("#CBD5E1")),
        ('VALIGN', (0, 0), (-1, -1), 'TOP'),
        ('PADDING', (0, 0), (-1, -1), 6),
    ]))
    story.append(t2)
    story.append(Spacer(1, 8))

    # 6. Database Schema (MongoDB)
    story.append(Paragraph("6. Database Schema (MongoDB)", h1_style))
    story.append(Paragraph("• <b>User:</b> <i>_id, name, email, passwordHash, createdAt</i>", bullet_style))
    story.append(Paragraph("• <b>Workspace:</b> <i>_id, userId, name, description, createdAt</i>", bullet_style))
    story.append(Paragraph("• <b>Environment:</b> <i>_id, workspaceId, name (e.g., Dev/Prod), variables: [{ key, value, isSecret, enabled }]</i>", bullet_style))
    story.append(Paragraph("• <b>Collection:</b> <i>_id, workspaceId, name, createdAt</i>", bullet_style))
    story.append(Paragraph("• <b>Folder:</b> <i>_id, collectionId, parentFolderId (optional), name</i>", bullet_style))
    story.append(Paragraph("• <b>ApiRequest:</b> <i>_id, collectionId, folderId (optional), name, method, url, headers, params, body</i>", bullet_style))
    story.append(Paragraph("• <b>MockEndpoint:</b> <i>_id, workspaceId, endpointId, rules: [{ headerKey, headerValue, statusCode, delayMs, responseBody }]</i>", bullet_style))
    story.append(Paragraph("• <b>RequestLog:</b> <i>_id, endpointId, method, headers, query, body, ip, statusCode, latencyMs, createdAt (TTL Index: expireAfterSeconds: 86400)</i>", bullet_style))

    # 7. Practical Demos
    story.append(Paragraph("7. Practical Demos & Prototype Plan", h1_style))
    story.append(Paragraph("<b>Demo 1: Postman-like API Testing & Saving</b>", h2_style))
    story.append(Paragraph(
        "Login -> Create Workspace 'My App' -> Create Environment 'Dev' (base_url = https://jsonplaceholder.typicode.com) -> Create Collection 'Users' & Folder 'Auth' -> Send GET {{base_url}}/users -> Inspect 200 OK JSON Tree -> Save. Re-login to verify full persistence.",
        body_style
    ))
    story.append(Paragraph("<b>Demo 2: Live Webhook & Custom Mock Rule</b>", h2_style))
    story.append(Paragraph(
        "Generate Mock Endpoint <i>/api/mock/ep_9x2k1</i> -> Add rule: if header <i>x-mock-mode: rate-limit</i>, return <i>429</i> with <i>2000ms</i> delay -> Hit it from the built-in API Client or cURL -> Watch it stream live in the SSE Inspector.",
        body_style
    ))

    doc.build(story)
    print("Finalised PDF generated successfully at:", PDF_PATH)

if __name__ == "__main__":
    build_pdf()
