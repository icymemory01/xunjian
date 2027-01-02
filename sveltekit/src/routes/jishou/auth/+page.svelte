<script>
	/** @type {{ form?: any, data: any }} */
	let { form, data } = $props();
	const prefix = $derived(data.jishouPrefix || '');
</script>

<svelte:head><title>登录 · 寻建急售专区</title></svelte:head>

<div class="container page-wrap" style="max-width:520px">
	<div class="form-card">
		<div class="eyebrow">URGENT SALE ACCOUNT</div>
		<h1 style="margin:0 0 6px;font-family:'Microsoft YaHei',sans-serif;color:var(--ink)">登录急售专区</h1>
		<p style="margin:0 0 18px;color:var(--muted);font-size:11px;line-height:1.7">急售区与主站共用账号。发布急售、联系卖家或进入卖家中心前，请先登录。</p>
		{#if form?.error}<div class="flash error">{form.error}</div>{/if}
		<form method="POST" class="form-grid" style="grid-template-columns:1fr">
			<label class="form-field"><span>手机号 / 邮箱</span><input name="identifier" value={form?.identifier || ''} autocomplete="username" required /></label>
			<label class="form-field"><span>密码</span><input name="password" type="password" autocomplete="current-password" required /></label>
			<div class="form-actions" style="justify-content:flex-start">
				<button class="btn btn-primary btn-md" type="submit">登录</button>
				<a class="btn btn-ghost btn-md" href={prefix || '/'}>返回急售首页</a>
			</div>
		</form>
		<div class="notice blue" style="margin-top:16px">还没有账号？请先在寻建主站注册，再回到急售区登录。</div>
	</div>
</div>
