<script>
	/** @type {{ form?: any }} */
	let { form } = $props();
</script>

<svelte:head><title>找回密码 · 寻建</title></svelte:head>

<div class="container page-wrap" style="max-width:520px">
	<div class="form-card">
		<div class="eyebrow">PASSWORD RESET</div>
		<h1 style="margin:0 0 6px;font-family:'Microsoft YaHei',sans-serif;color:var(--ink)">找回密码</h1>
		<p style="margin:0 0 18px;color:var(--muted);font-size:11px;line-height:1.7">通过账号绑定的手机号验证码重置密码。重置后该账号的旧登录会话全部失效。</p>
		{#if form?.error}<div class="flash error">{form.error}</div>{/if}
		{#if form?.info}<div class="flash success">{form.info} {#if form.demoCode}验证码：<strong>{form.demoCode}</strong>{/if}</div>{/if}
		<form method="POST" action="?/reset" class="form-grid" style="grid-template-columns:1fr">
			<label class="form-field"><span>手机号 / 邮箱</span><input name="identifier" value={form?.identifier || ''} placeholder="已注册的手机号或邮箱" required /></label>
			<label class="form-field"><span>验证码</span><input name="code" inputmode="numeric" maxlength="6" placeholder="6 位验证码" required /></label>
			<label class="form-field"><span>新密码</span><input name="password" type="password" autocomplete="new-password" placeholder="8-64 位，含字母和数字" required /></label>
			<div class="form-actions" style="justify-content:flex-start">
				<button class="btn btn-outline btn-md" type="submit" formaction="?/requestCode" formnovalidate>获取验证码</button>
				<button class="btn btn-primary btn-md" type="submit">重置密码</button>
				<a class="btn btn-ghost btn-md" href="/auth">返回登录</a>
			</div>
		</form>
	</div>
</div>
