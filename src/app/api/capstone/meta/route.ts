import { NextResponse } from "next/server";
export async function GET() {
  return NextResponse.json({
    service: "capstone", 
    specVersion: "2", 
    domain: "inventory", // specify you chose the inventory/bakery domain
    studentToken: process.env.SITE_TOKEN, 
  });
}
