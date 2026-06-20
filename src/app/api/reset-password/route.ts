import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const { email, resetLink } = await req.json();

    if (!email || !resetLink) {
      return NextResponse.json({ error: "Email and reset link are required" }, { status: 400 });
    }

    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": "GnpM9dxfrLNYw3gh", // paste your Brevo API key here
      },
      body: JSON.stringify({
        sender: { name: "Bharat AI", email: "bharatstudentai2026@gmail.com" },
        to: [{ email }], // ✅ dynamic — sends to whoever requested reset
        subject: "Reset Your Bharat AI Password",
        htmlContent: `<div style="background:#0a0a0a;padding:40px 20px;font-family:'Segoe UI',Arial,sans-serif;"><div style="max-width:600px;margin:0 auto;background:#141414;border:1px solid #2a2a2a;border-radius:24px;overflow:hidden;"><div style="height:4px;background:linear-gradient(90deg,#f97316,#ffffff,#22c55e);"></div><div style="padding:40px;"><h1 style="color:#ffffff;font-size:28px;font-weight:800;margin:0 0 16px;">Password Reset Request</h1><p style="color:#71717a;font-size:15px;line-height:1.6;margin:0 0 32px;">Reset your <span style="color:#f97316;font-weight:600;">Bharat AI</span> password for <span style="color:#ffffff;font-weight:600;">${email}</span></p><a href="${resetLink}" style="display:inline-block;background:#f97316;color:#ffffff;font-size:16px;font-weight:700;text-decoration:none;padding:16px 48px;border-radius:14px;">Reset My Password</a><p style="color:#52525b;font-size:12px;margin:24px 0 0;">Link expires in 1 hour. If you didn't request this, ignore this email.</p></div><div style="height:4px;background:linear-gradient(90deg,#f97316,#ffffff,#22c55e);"></div></div></div>`,
      }),
    });

    if (!response.ok) {
      const errorData = await response.json();
      throw new Error(errorData.message || "Brevo API error");
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Something went wrong";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}