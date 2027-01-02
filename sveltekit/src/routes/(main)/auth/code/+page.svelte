<script>
	/** @type {{ form?: any }} */
	let { form } = $props();
</script>

<svelte:head><title>验证码登录 · 寻建</title></svelte:head>

<div class="container page-wrap" style="max-width:520px">
	<div class="form-card">
		<div class="eyebrow">SMS LOGIN</div>
		<h1 style="margin:0 0 6px;font-family:'Microsoft YaHei',sans-serif;color:var(--ink)">手机验证码登录</h1>
		<p style="margin:0 0 18px;color:var(--muted);font-size:11px;line-height:1.7">验证码发送到账号绑定的手机号，邮箱不发送验证码。</p>
		{#if form?.error}<div class="flash error">{form.error}</div>{/if}
		{#if form?.info}<div class="flash success">{form.info} {#if form.demoCode}验证码：<strong>{form.demoCode}</strong>{/if}</div>{/if}
		<form method="POST" action="?/login" class="form-grid" style="grid-template-columns:1fr">
			<label class="form-field"><span>手机号</span><input name="phone" value={form?.phone || ''} placeholder="11 位手机号" required /></label>
			<label class="form-field"><span>验证码</span><input name="code" inputmode="numeric" maxlength="6" placeholder="6 位验证码" required /></label>
			<div class="form-actions" style="justify-content:flex-start">
				<button class="btn btn-outline btn-md" type="submit" formaction="?/requestCode" formnovalidate>获取验证码</button>
				<button class="btn btn-primary btn-md" type="submit">验证码登录</button>
				<a class="btn btn-ghost btn-md" href="/auth">密码登录</a>
			</div>
		</form>
		<div class="notice blue" style="margin-top:16px">当前为演示模式，验证码会直接显示。生产接入阿里云短信后改为真实发送。</div>
	</div>
</div>
