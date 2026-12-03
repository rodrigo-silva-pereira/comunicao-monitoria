"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { signInWithGoogle } from "@/utils/actions";
import { FcGoogle } from "react-icons/fc";
import { createClient } from "@/utils/supabase/client";

function AlertaErroLogin() {
  const searchParams = useSearchParams();
  const erro = searchParams.get("erro");
  const oauthError = searchParams.get("error");

  if (!erro && !oauthError) return null;

  return (
    <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
      {
        "Acesso negado: utilize seu e-mail institucional da UFJF (@estudante.ufjf.br ou @ufjf.br)."
      }
    </div>
  );
}

async function handleLoginDocenteDemo() {
  const supabase = createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: "docente.teste@ufjf.br",
    password: "SenhaTeste123!",
  });

  if (error) {
    alert("Erro ao entrar como docente: " + error.message);
    return;
  }

  window.location.href = "/";
}

export default function LoginPage() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-slate-50 px-4">
      <Card className="w-full max-w-md shadow-sm">
        <CardHeader className="text-center space-y-2">
          <div className="mx-auto w-12 h-12 rounded-xl bg-red-800 text-white flex items-center justify-center font-bold text-lg">
            UFJF
          </div>
          <CardTitle className="text-2xl font-bold">
            TeleMonitorias UFJF
          </CardTitle>
          <CardDescription>
            Plataforma de comunicação e materiais de apoio das monitorias
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          <Suspense fallback={null}>
            <AlertaErroLogin />
          </Suspense>

          <Button
            onClick={signInWithGoogle}
            variant="outline"
            className="w-full h-11 text-base font-medium gap-3 cursor-pointer"
          >
            <FcGoogle className="w-5 h-5" />
            Continuar com Google Institucional
          </Button>
        </CardContent>

        <CardFooter className="justify-center border-t">
          <p className="text-xs text-muted-foreground flex items-center gap-1.5">
            Exclusivo para contas @estudante.ufjf.br e @ufjf.br
          </p>
        </CardFooter>
      </Card>
      <button
        type="button"
        onClick={handleLoginDocenteDemo}
        className="mt-6 text-xs text-zinc-400 underline-offset-4 hover:text-zinc-600 hover:underline"
      >
        Acesso Docente (Demo)
      </button>
    </div>
  );
}
