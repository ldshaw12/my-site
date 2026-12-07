import { NextResponse } from "next/server";
export async function GET() {
  return NextResponse.json({
    service: "capstone", 
    specVersion: "2", // Changed from "1" to "2"
    domain: "inventory", 
    studentToken: process.env.SITE_TOKEN, 
  });
}
