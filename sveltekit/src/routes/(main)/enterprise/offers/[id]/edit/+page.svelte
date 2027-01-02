<script>
	import XUNJIAN from '#lib/data.js';

	/** @type {{ data: any, form?: any }} */
	let { data, form } = $props();
	const offer = $derived(data.offer);
</script>

<svelte:head><title>编辑货源 · 寻建</title></svelte:head>

<div class="container page-wrap">
	<div class="page-headline">
		<div>
			<div class="eyebrow">EDIT LISTING</div>
			<h1>编辑货源挂单</h1>
			<p>{offer.category} · {offer.spec} · 当前审核状态：{offer.reviewStatus || 'pending'}</p>
		</div>
		<a class="btn btn-ghost btn-md" href="/enterprise">返回企业后台</a>
	</div>

	{#if form?.error}<div class="flash error">{form.error}</div>{/if}

	<form method="POST" enctype="multipart/form-data" class="form-card">
		<div class="form-grid">
			<label class="form-field"><span>材料品类</span><select name="category" required><option value="">请选择</option>{#each Object.keys(XUNJIAN.catalog) as category}<option value={category} selected={offer.category === category}>{category}</option>{/each}</select></label>
			<label class="form-field"><span>规格</span><input name="spec" value={offer.spec || ''} required /></label>
			<label class="form-field"><span>类型</span><select name="listingType"><option value="normal" selected={offer.listingType !== 'urgent'}>常规</option><option value="urgent" selected={offer.listingType === 'urgent'}>急售</option></select></label>
			<label class="form-field"><span>质量等级</span><select name="qualityGrade"><option value="A" selected={offer.qualityGrade === 'A'}>A</option><option value="B" selected={!offer.qualityGrade || offer.qualityGrade === 'B'}>B</option><option value="C" selected={offer.qualityGrade === 'C'}>C</option></select></label>
			<label class="form-field"><span>可供数量</span><input name="capacity" type="number" min="0.01" step="0.01" value={offer.capacity} required /></label>
			<label class="form-field"><span>成本价</span><input name="cost" type="number" min="0" step="0.01" value={offer.cost} required /></label>
			<label class="form-field"><span>报价</span><input name="price" type="number" min="0.01" step="0.01" value={offer.price} required /></label>
			<label class="form-field"><span>交期（天）</span><input name="days" type="number" min="0" value={offer.leadDays} required /></label>
			<label class="form-field span-2"><span>备注</span><input name="note" value={offer.note || ''} /></label>
			<label class="form-field"><span>急售原因</span><input name="urgentReason" value={offer.urgentReason || ''} /></label>
			<label class="form-field"><span>批次号</span><input name="batchNo" value={offer.batchNo || ''} /></label>
			<label class="form-field"><span>仓库</span><input name="warehouse" value={offer.warehouse || ''} /></label>
			<label class="form-field"><span>适用说明</span><input name="usageNote" value={offer.usageNote || ''} /></label>
			<label class="form-field"><span>生产日期</span><input name="productionDate" value={offer.productionDate || ''} /></label>
			<label class="form-field"><span>检测 / 质保说明</span><input name="testReport" value={offer.testReport || ''} /></label>
			<label class="form-field span-2"><span>追加实物图片</span><input name="image" type="file" accept=".jpg,.jpeg,.png,.webp" /></label>
			{#if offer.images?.length}<div class="form-field span-2"><span>已有图片</span><div class="tag-row">{#each offer.images as image}<a href={image} target="_blank" rel="noopener"><img src={image} alt={offer.category} style="width:110px;height:80px;object-fit:cover;border-radius:6px" /></a>{/each}</div></div>{/if}
		</div>
		<div class="notice">修改后货源会重新进入待审核状态。</div>
		<div class="form-actions"><a class="btn btn-ghost btn-md" href="/enterprise">取消</a><button class="btn btn-primary btn-md" type="submit">保存并重新提交审核</button></div>
	</form>
</div>
