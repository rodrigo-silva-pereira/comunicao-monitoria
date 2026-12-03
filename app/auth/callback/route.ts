import { NextResponse } from "next/server";
import { createClient } from "@/utils/supabase/server";

const DOMINIOS_PERMITIDOS = ["@estudante.ufjf.br", "@ufjf.br"];

function ehEmailInstitucional(email?: string | null): boolean {
  if (!email) return false;
  const emailLower = email.toLowerCase().trim();
  return DOMINIOS_PERMITIDOS.some((dominio) => emailLower.endsWith(dominio));
}

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user) {
      if (!ehEmailInstitucional(data.user.email)) {
        await supabase.auth.signOut();
        return NextResponse.redirect(`${origin}/login?erro=dominio_invalido`);
      }

      return NextResponse.redirect(`${origin}/`);
    }
  }

  return NextResponse.redirect(`${origin}/login?erro=autenticacao`);
}