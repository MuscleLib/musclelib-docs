# MuscleLib Docs

Site da documentação da MuscleLib API, em inglês, português e espanhol: <https://musclelib-docs.vercel.app>

O build lê os textos, a especificação da API e os modelos de página e gera HTML pronto em `dist/`.

## Quero mudar...

| O quê | Onde |
| --- | --- |
| Textos das páginas, título e descrição para o Google | `content/<idioma>/ui.json` |
| Descrição de endpoints e parâmetros | `content/<idioma>/reference.json` |
| Termos de uso e privacidade | `content/<idioma>/terms.md` e `privacy.md` |
| Número de exercícios e imagens do início | `content/stats.json` |
| Endpoints, parâmetros e exemplos de resposta | mude a API e rode `npm run update-reference` |
| Menu do topo, rodapé, menu lateral, `<head>` | `src/partials/` |
| Estrutura de uma página | `src/pages/` |
| Cores e botões | `src/styles/base.css` |
| Aparência de uma página | arquivo de mesmo nome em `src/styles/` |
| Visual e código de cada endpoint | `tools/reference.js` e `src/styles/reference.css` |
| Imagens | `public/images/` |
| Criar uma página ou um idioma | `tools/config.js` |

## Pastas

```
api-spec/    especificação e respostas copiadas da API (geradas, não editar)
content/     textos, uma pasta por idioma
public/      arquivos copiados sem mudança para o site
src/
  pages/     home, reference, legal, not-found
  partials/  trechos usados em várias páginas
  styles/    base e layout em todas; o resto só na página de mesmo nome
  scripts/   site e theme em todas; sidebar e request-tester na referência
tools/       build e verificação
dist/        site gerado (não vai para o Git)
```

Em `tools/`: `config.js` (pastas, idiomas, páginas), `build.js` (gera o site), `templates.js` (sintaxe dos modelos), `reference.js` (endpoints), `seo.js` (buscadores e sitemap), `validate.js` (textos, links e âncoras), `dev.js` (prévia) e `update-reference.js` (copia da API).

## Comandos

```bash
npm install
npm run dev                # prévia em http://localhost:4173, atualiza ao salvar
npm run build              # gera e verifica dist/
npm run update-reference   # atualiza api-spec/ a partir da API publicada
```

O build para se faltar uma tradução ou se houver link quebrado. A Vercel roda `npm run build` a cada envio.
Em `stats.json`, conte os arquivos no repositório `musclelib-api`, sem supor duas imagens por exercício.
