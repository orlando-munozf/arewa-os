"""Prueba de la versión web (index.html) con un Supabase simulado: inicio de sesión, verificación en dos pasos,
guardar en la base, recargar, salir, enlace de recuperación y archivos privados. No toca la base real.
Uso: servir la raíz del repo en 127.0.0.1:8766 y correr  python3 tests/e2e_web.py"""
import asyncio, os, sys
from playwright.async_api import async_playwright

BASE = 'http://127.0.0.1:8766/'
OUT = os.environ.get('SHOTS', '/tmp/shots')
os.makedirs(OUT, exist_ok=True)
MOCK = open(os.path.join(os.path.dirname(__file__), 'supabase_mock.js'), encoding='utf-8').read()

async def main():
    errs, notes = [], []
    async with async_playwright() as p:
        b = await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900})

        async def inject(route):
            r = await route.fetch(); body = await r.text()
            body = body.replace('<script>globalThis.AREWA_SUPA', '<script>' + MOCK + '</script>\n<script>globalThis.AREWA_SUPA', 1)
            await route.fulfill(response=r, body=body)
        await ctx.route('**/127.0.0.1:8766/', inject)
        await ctx.route('**/127.0.0.1:8766/index.html', inject)
        pg = await ctx.new_page()
        pg.on('console', lambda m: errs.append(('console', m.text)) if m.type == 'error' and 'fonts.g' not in m.text and 'ERR_' not in m.text else None)
        pg.on('pageerror', lambda e: errs.append(('pageerror', str(e))))

        async def txt(): return await pg.inner_text('#app')
        def check(cond, what):
            (notes if cond else errs).append(('ok' if cond else 'FALLA', what))

        await pg.goto(BASE); await pg.wait_for_timeout(700)
        check('Entrar' in await txt(), 'muestra pantalla de entrar')
        await pg.screenshot(path=f'{OUT}/w_login.png')
        await pg.fill('input[name=email]', 'orlando@arewamx.com'); await pg.fill('input[name=password]', 'mala')
        await pg.click('form[data-auth=login] button[type=submit]'); await pg.wait_for_timeout(300)
        check('incorrectos' in await txt(), 'contraseña mala avisa')
        await pg.fill('input[name=email]', 'orlando@arewamx.com'); await pg.fill('input[name=password]', 'Correcta12345')
        await pg.click('form[data-auth=login] button[type=submit]'); await pg.wait_for_timeout(500)
        check('Activa la verificación' in await txt(), 'pide activar dos pasos la primera vez')
        await pg.screenshot(path=f'{OUT}/w_enroll.png')
        await pg.fill('input[name=code]', '000000'); await pg.click('form[data-auth=verify] button[type=submit]'); await pg.wait_for_timeout(300)
        check('incorrecto' in await txt(), 'código malo avisa')
        await pg.fill('input[name=code]', '123456'); await pg.click('form[data-auth=verify] button[type=submit]'); await pg.wait_for_timeout(1200)
        kind = await pg.evaluate("A.S && A.S.adapter.kind"); env = await pg.evaluate("A.S && A.S.env")
        check(kind == 'supabase' and env == 'real', f'entra a REAL con Supabase ({kind}, {env})')
        await pg.screenshot(path=f'{OUT}/w_app.png')
        r = await pg.evaluate("A.ops.createLead({ company: 'Prueba Web', channel: 'Referido', contact_name: 'Ana Prueba' }).ok")
        await pg.wait_for_timeout(1800)
        docs = await pg.evaluate("Object.keys(__mock.docs)")
        check(r and any('|leads|' in k for k in docs), 'el lead se guarda en crm_docs')
        check(any('|audit|' in k for k in docs), 'la bitácora mensual se guarda')
        pend = await pg.evaluate("A.S.adapter.pending")
        check(pend == 0, 'no quedan cambios pendientes')
        # archivos privados
        await pg.evaluate("""(async () => { const inv = A.S.put('invoices', { id: 'inv-TEST', uuid: 'ABCD-1234', issued_at: '2026-12-04', total: 1160 });
            await A.storeInvoiceFiles(inv, new File(['<x/>'], 'f.xml', { type: 'text/xml' }), new File(['%PDF'], 'f.pdf', { type: 'application/pdf' })); })()""")
        await pg.wait_for_timeout(800)
        inv = await pg.evaluate("A.S.get('invoices','inv-TEST')")
        files = await pg.evaluate("Object.keys(__mock.files)")
        check(inv.get('pdf_path', '').endswith('/2026/abcd-1234.pdf') and len(files) == 2, f'facturas al almacenamiento privado {files}')
        await pg.evaluate("A.S.remove('invoices','inv-TEST')"); await pg.wait_for_timeout(600)
        # recargar: sesión y datos siguen
        await pg.reload(); await pg.wait_for_timeout(1500)
        n = await pg.evaluate("A.S && A.S.all('leads').length")
        check(n == 1, f'tras recargar sigue la sesión y el lead ({n})')
        await pg.evaluate("location.hash='leads'"); await pg.wait_for_timeout(500)
        check('Prueba Web' in await pg.inner_text('#main'), 'el lead aparece en la lista')
        await pg.screenshot(path=f'{OUT}/w_leads.png')
        # salir
        await pg.click('[data-act=signOut]'); await pg.wait_for_timeout(1500)
        check('Entrar' in await txt(), 'Salir regresa a la pantalla de entrar')
        # volver a entrar: ahora pide código (ya tiene verificación)
        await pg.fill('input[name=email]', 'orlando@arewamx.com'); await pg.fill('input[name=password]', 'Correcta12345')
        await pg.click('form[data-auth=login] button[type=submit]'); await pg.wait_for_timeout(500)
        check('Código de verificación' in await txt(), 'segunda vez pide el código')
        await pg.screenshot(path=f'{OUT}/w_challenge.png')
        await pg.fill('input[name=code]', '123456'); await pg.click('form[data-auth=verify] button[type=submit]'); await pg.wait_for_timeout(1200)
        check(await pg.evaluate("A.S && A.S.all('leads').length") == 1, 'con código entra y ve sus datos')
        # enlace de recuperación de contraseña (sesión sin segundo paso)
        await pg.evaluate("__mock.aal = 'aal1'; localStorage.setItem('mockdb', JSON.stringify(__mock))")
        await pg.goto('about:blank'); await pg.goto(BASE + '#access_token=x&refresh_token=y&type=recovery'); await pg.wait_for_timeout(800)
        check('Código de verificación' in await txt(), 'recuperación con verificación activa: primero el código')
        await pg.fill('input[name=code]', '123456'); await pg.click('form[data-auth=verify] button[type=submit]'); await pg.wait_for_timeout(500)
        check('Crea tu contraseña' in await txt(), 'luego pide la contraseña nueva')
        await pg.screenshot(path=f'{OUT}/w_setpw.png')
        await pg.fill('input[name=pw]', 'corta'); await pg.fill('input[name=pw2]', 'corta'); await pg.click('form[data-auth=setpw] button[type=submit]'); await pg.wait_for_timeout(300)
        check('10 caracteres' in await txt(), 'contraseña corta avisa')
        await pg.fill('input[name=pw]', 'NuevaClave2026'); await pg.fill('input[name=pw2]', 'NuevaClave2026'); await pg.click('form[data-auth=setpw] button[type=submit]'); await pg.wait_for_timeout(1200)
        check(await pg.evaluate("__mock.pw") == 'NuevaClave2026' and await pg.evaluate("!!(A.S && A.S.ready)"), 'guarda la contraseña y entra')
        # enlace vencido
        await pg.evaluate("A.started=false; __mock.user=null; localStorage.setItem('mockdb', JSON.stringify(__mock))")
        await pg.goto('about:blank'); await pg.goto(BASE + '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired'); await pg.wait_for_timeout(800)
        check('venció' in await txt(), 'enlace vencido explica qué hacer')
        # celular
        m = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
        await m.route('**/127.0.0.1:8766/', inject)
        mp = await m.new_page(); await mp.goto(BASE); await mp.wait_for_timeout(700)
        await mp.screenshot(path=f'{OUT}/w_m_login.png')
        await b.close()
    for n in notes: print('OK  ', n[1])
    for e in errs: print('FALLA', e)
    print(f'\n{len(notes)} correctas, {len(errs)} fallas')
    sys.exit(1 if errs else 0)

asyncio.run(main())
