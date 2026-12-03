# MK8 Deluxe Cup — Campeonato Semanal

Aplicação web estilo arcade (Mario Kart 8 Deluxe) para gerenciar campeonatos semanais de **Segunda a Sexta** (sessões **20h–21h** e **23h–00h**), com:

- **Lista Diária**: 12 vagas por campeonato com trava automática após inscrição, confirmação explícita, bloqueio de nomes duplicados, autocompletar para consistência no ranking, lista de espera automática e botão de copiar lista formatada para o WhatsApp.
- **Calendário Mensal**: Visão do mês com todas as sessões e contagem de vagas (`X/12`).
- **Ranking Semanal & Ranking do Mês**: Pódio Top 3 e tabela geral calculados automaticamente assim que o ADM lança os pontos diários.
- **Painel ADM**: Login seguro para criar/editar/excluir campeonatos (datas e horários), gerar a grade Seg–Sex (20h e 23h) com 1 clique, remover ou alterar participantes travados, lançar pontuação diária e renomear/unificar pilotos duplicados.

---

## Como rodar localmente

```bash
npm install
npm run dev
```

Sem configurar o `.env`, o app roda em **Modo Demonstração Local** (salvo no `localStorage` do seu navegador), com senha ADM padrão:
- **Senha:** `ADMK8`

---

## Como colocar online com Supabase (Grátis)

1. Crie um projeto gratuito em [supabase.com](https://supabase.com).
2. No painel do Supabase, vá em **SQL Editor**, cole todo o conteúdo de `supabase/schema.sql` e execute (**Run**).
3. Vá em **Authentication → Users → Add user** e crie o usuário do ADM com o e-mail `adm@mk8.cup` (ou outro configurado em `VITE_ADMIN_EMAIL`) e a senha desejada (ex: `ADMK8`).
4. Copie o **UID** do usuário criado e execute no **SQL Editor**:
   ```sql
   insert into public.admins (user_id, email)
   values ('COLE-O-UID-AQUI', 'adm@mk8.cup');
   ```
5. Crie um arquivo `.env` na raiz do projeto (baseado no `.env.example`):
   ```env
   VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
   VITE_SUPABASE_ANON_KEY=SUA-ANON-KEY
   VITE_ADMIN_EMAIL=adm@mk8.cup
   ```
6. Suba para a **Vercel** ou **Netlify** (com as mesmas variáveis `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`) para compartilhar o link com todo o grupo!
