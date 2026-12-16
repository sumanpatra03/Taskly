import { createClient } from '@/utils/supabase/server';
import { escapeHtml } from '@/utils/html';
import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  service: 'gmail',
  auth: {
    user: process.env.GMAIL_USER,
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { to, username, projectName, invitedByUsername, projectId, role } =
      await request.json();

    if (!to || !projectId || !role) {
      return NextResponse.json(
        { error: 'Missing required invitation fields' },
        { status: 400 }
      );
    }

    const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
    const inviteLink = `${baseUrl}/invites/${encodeURIComponent(projectId)}?role=${encodeURIComponent(role)}`;

    const isMockMode =
      !process.env.GMAIL_USER ||
      !process.env.GMAIL_APP_PASSWORD ||
      process.env.GMAIL_APP_PASSWORD === 'your_16_char_app_password';

    if (isMockMode) {
      return NextResponse.json({ success: true, mocked: true });
    }

    const safeUsername = escapeHtml(String(username || 'there'));
    const safeProject = escapeHtml(String(projectName || 'a project'));
    const safeInviter = escapeHtml(String(invitedByUsername || 'A teammate'));
    const safeLink = escapeHtml(inviteLink);

    await transporter.sendMail({
      from: `Taskly <${process.env.GMAIL_USER}>`,
      to,
      subject: `You've been invited to join ${projectName || 'a project'} on Taskly`,
      html: `
        <div style="font-family:sans-serif;max-width:465px;margin:40px auto;border:1px solid #eaeaea;border-radius:4px;padding:20px">
          <h1 style="font-size:24px;font-weight:400;text-align:center">
            Join <strong>${safeProject}</strong> on <strong>Taskly</strong>
          </h1>
          <p>Hello ${safeUsername},</p>
          <p><strong>${safeInviter}</strong> has invited you to the <strong>${safeProject}</strong> project on <strong>Taskly</strong>.</p>
          <div style="text-align:center;margin:32px 0">
            <a href="${safeLink}" style="background-color:rgb(34,197,94);border-radius:4px;color:white;font-size:12px;font-weight:600;text-decoration:none;padding:12px 20px">
              Accept Invite
            </a>
          </div>
          <p>Or copy this URL: <a href="${safeLink}">${safeLink}</a></p>
          <p style="color:#666;font-size:12px">Team at Taskly</p>
        </div>
      `,
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error('Email error:', error);
    return NextResponse.json(
      {
        error: 'Failed to send email',
        details: error?.message || String(error),
      },
      { status: 500 }
    );
  }
}
