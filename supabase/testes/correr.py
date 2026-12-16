#!/usr/bin/env python3
"""Corre os testes SQL numa base PostgreSQL 16 vazia.

Para cada teste: cria uma base nova, carrega stub.sql (imita o Supabase: auth, storage),
depois as migrações de supabase/migrations por ordem, e por fim o teste.

Um teste passa quando:
  1. cada coluna chamada "esperado X" tem o valor X (ex.: "esperado 9.33", "esperado true",
     "esperado vazio (...)" = sem valor);
  2. os erros (ERROR) são exatamente os mesmos que estão guardados em esperado/<teste>.erros
     (os testes provocam erros de propósito, para provar que as regras de acesso recusam).

Uso:
  python3 supabase/testes/correr.py                 # todos
  python3 supabase/testes/correr.py rls equip       # só estes
  python3 supabase/testes/correr.py --guardar rls   # aceita os erros atuais como os esperados

Ligação: usa as variáveis habituais do PostgreSQL (PGHOST, PGUSER, PGPASSWORD...).
"""
import os
import re
import subprocess
import sys
from pathlib import Path

PASTA = Path(__file__).resolve().parent
MIGRACOES = PASTA.parent / "migrations"
ESPERADO = PASTA / "esperado"
IGNORAR = {"stub.sql"}


def psql(base, *args, entrada=None):
    cmd = ["psql", "-X", "-q", "-A", "-F", "\t", "-d", base, *args]
    return subprocess.run(cmd, input=entrada, capture_output=True, text=True, cwd=PASTA.parent.parent)


def preparar(base):
    r = psql("postgres", "-c", f'drop database if exists "{base}"', "-c", f'create database "{base}"')
    if r.returncode:
        sys.exit("Não foi possível criar a base de teste: " + r.stderr)
    for f in [PASTA / "stub.sql", *sorted(MIGRACOES.glob("*.sql"))]:
        r = psql(base, "-v", "ON_ERROR_STOP=1", "-f", str(f))
        if r.returncode:
            sys.exit(f"Erro ao carregar {f.name}:\n{r.stderr}")


def valor_esperado(cab):
    # "esperado 12.50 (à mão)" -> "12.50"; "esperado vazio (...)" -> ""
    if not cab.startswith("esperado ") or cab.startswith("esperado acima"):
        return None
    v = cab[len("esperado "):].split(" (")[0].strip()
    return "" if v.startswith("vazio") else v


def verificar(saida):
    problemas = []
    linhas = saida.split("\n")
    for i, l in enumerate(linhas):
        if "\t" not in l and not l.startswith("esperado "):
            continue
        cabs = l.split("\t")
        if not any(c.startswith("esperado ") for c in cabs):
            continue
        vals = linhas[i + 1].split("\t") if i + 1 < len(linhas) else []
        if len(vals) != len(cabs):
            # coluna única com valor vazio
            vals = vals + [""] * (len(cabs) - len(vals))
        for c, v in zip(cabs, vals):
            e = valor_esperado(c)
            if e is not None and v.strip() != e:
                problemas.append(f'"{c}": deu "{v}"')
    return problemas


def erros(saida_erros):
    return [re.sub(r"^psql:[^:]*:", "", l).strip() for l in saida_erros.split("\n") if "ERROR:" in l]


def main():
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    guardar = "--guardar" in sys.argv
    testes = sorted(p for p in PASTA.glob("*.sql") if p.name not in IGNORAR)
    if args:
        testes = [p for p in testes if p.stem in args]
    ESPERADO.mkdir(exist_ok=True)
    falhados = []
    for t in testes:
        base = "teste_" + t.stem
        preparar(base)
        r = psql(base, "-f", str(t))
        problemas = verificar(r.stdout)
        errs = erros(r.stderr)
        f_err = ESPERADO / (t.stem + ".erros")
        if guardar:
            f_err.write_text("\n".join(errs) + ("\n" if errs else ""), encoding="utf-8")
        esperados = f_err.read_text(encoding="utf-8").split("\n") if f_err.exists() else []
        esperados = [e for e in esperados if e]
        if errs != esperados:
            novos = [e for e in errs if e not in esperados]
            faltam = [e for e in esperados if e not in errs]
            problemas += [f"erro novo: {e}" for e in novos] + [f"devia dar erro e não deu: {e}" for e in faltam]
            if not novos and not faltam:
                problemas.append("os erros mudaram de ordem ou de número")
        psql("postgres", "-c", f'drop database if exists "{base}"')
        print(("✓ " if not problemas else "✗ ") + t.name)
        for p in problemas[:20]:
            print("    " + p)
        if problemas:
            falhados.append(t.name)
    print(f"\n{len(testes) - len(falhados)} de {len(testes)} testes SQL passaram.")
    sys.exit(1 if falhados else 0)


if __name__ == "__main__":
    main()
