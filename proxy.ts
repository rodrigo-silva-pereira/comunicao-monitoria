import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (cookiesToSet) => {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value);
            response.cookies.set(name, value, options);
          });
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;

  if (!user) {
    if (pathname === "/" || pathname.startsWith("/primeiro-acesso")) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
    return response;
  }

  const { data: perfil } = await supabase
    .from("usuarios")
    .select("tipo_perfil, comprovante_validado")
    .eq("id", user.id)
    .single();

  const ehModoAtualizacao = request.nextUrl.searchParams.get("atualizar") === "true"
  const emailUsuario = (user.email ?? "").toLowerCase();
  const ehEmailDocente =
    (emailUsuario.endsWith("@ufjf.br") || emailUsuario.endsWith(".ufjf.br")) &&
    !emailUsuario.endsWith("@estudante.ufjf.br");

  if (
    ehEmailDocente &&
    (perfil?.tipo_perfil !== "DOCENTE" || !perfil?.comprovante_validado)
  ) {
    await supabase
      .from("usuarios")
      .update({ tipo_perfil: "DOCENTE", comprovante_validado: true })
      .eq("id", user.id);

    if (pathname === "/primeiro-acesso") {
      return NextResponse.redirect(new URL("/", request.url));
    }
  }

  const ehDocente = perfil?.tipo_perfil === "DOCENTE" || ehEmailDocente;

  const acessoLiberado =
    ehDocente || Boolean(perfil?.comprovante_validado);

  if (!acessoLiberado && pathname !== "/primeiro-acesso") {
    return NextResponse.redirect(new URL("/primeiro-acesso", request.url));
  }

  if (acessoLiberado && pathname.startsWith("/login")) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  if (
    acessoLiberado &&
    pathname.startsWith("/primeiro-acesso") &&
    (!ehModoAtualizacao || ehDocente)
  ) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return response;
}

export const config = {
  matcher: ["/", "/login", "/primeiro-acesso/:path*"],
}
