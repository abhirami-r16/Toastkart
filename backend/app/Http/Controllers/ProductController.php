<?php

namespace App\Http\Controllers;

use App\Models\Product;
use App\Models\MeeshoProduct;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class ProductController extends Controller
{
    private function processBase64Image($imageString, $prefix = 'product')
    {
        if (is_string($imageString) && Str::startsWith($imageString, 'data:image')) {
            $imageParts = explode(';base64,', $imageString);
            if (count($imageParts) === 2) {
                $imageTypeAux = explode('image/', $imageParts[0]);
                $imageType = $imageTypeAux[1] ?? 'png';
                $imageBase64 = base64_decode($imageParts[1]);
                $imageName = $prefix . '_' . Str::random(10) . '.' . $imageType;
                
                Storage::disk('public')->put('products/' . $imageName, $imageBase64);
                return '/storage/products/' . $imageName;
            }
        }
        return $imageString;
    }


    private function validateBase64ImageSizes(Request $request)
    {
        $maxBytes = 5 * 1024 * 1024;

        $checkImage = function ($value, $field) use ($maxBytes) {
            if (!is_string($value) || !Str::startsWith($value, 'data:image')) {
                return;
            }

            if (!preg_match('/^data:image\/[a-zA-Z0-9.+-]+;base64,(.*)$/s', $value, $matches)) {
                throw ValidationException::withMessages([
                    $field => 'Invalid image data. Please upload a valid image.',
                ]);
            }

            $decoded = base64_decode($matches[1], true);

            if ($decoded === false) {
                throw ValidationException::withMessages([
                    $field => 'Invalid image encoding. Please upload the image again.',
                ]);
            }

            if (strlen($decoded) > $maxBytes) {
                throw ValidationException::withMessages([
                    $field => 'Each product image must be 5 MB or smaller.',
                ]);
            }
        };

        $checkImage($request->input('image'), 'image');

        $images = $request->input('images', []);

        if (is_array($images)) {
            foreach ($images as $index => $item) {
                $url = is_array($item) ? ($item['url'] ?? null) : $item;
                $checkImage($url, "images.$index");
            }
        }
    }

    public function index(Request $request)
    {
        $query = Product::with([
            'category:id,name,slug', 
            'store:id,name,slug,subdomain'
        ]);

        if ($request->has('store_id') && $request->store_id) {
            $query->where('store_id', $request->store_id);
        }

        if ($request->has('owner_id') && $request->owner_id) {
            $query->whereHas('store', function ($q) use ($request) {
                $q->where('user_id', $request->owner_id);
            });
        }

        if ($request->has('category_id') && $request->category_id) {
            $query->where('category_id', $request->category_id);
        }

        if ($request->has('is_active')) {
            $query->where('is_active', filter_var($request->is_active, FILTER_VALIDATE_BOOLEAN));
        }

        if ($request->has('search') && $request->search) {
            $search = $request->search;
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('sku', 'like', "%{$search}%")
                  ->orWhere('description', 'like', "%{$search}%");
            });
        }

        $products = $query->select([
            'id', 'store_id', 'category_id', 'subcategory', 'name', 'slug', 'sku', 
            'price', 'compare_price', 'image', 'status', 'is_active', 
            'color', 'size', 'piece_per_carton', 'description', 'images', 'stock_quantity'
        ])->orderBy('id', 'desc')->get();

        return response()->json($products);
    }

    public function store(Request $request)
    {
        $this->validateBase64ImageSizes($request);

        $validated = $request->validate([
            'store_id'        => 'nullable|integer',
            'category_id'     => 'nullable|integer',
            'subcategory'     => 'nullable|string|max:255',
            'name'            => 'required|string|max:255',
            'price'           => 'required|numeric|min:0',
            'compare_price'   => 'nullable|numeric|min:0',
            'stock_quantity'  => 'required|integer|min:0',
            'sku'             => 'nullable|string|max:100',
            'description'     => 'nullable|string',
            'image'           => 'nullable|string',
            'is_active'       => 'nullable|boolean',
            'store_name'      => 'nullable|string|max:255',
            'store_slug'      => 'nullable|string|max:255',
            'store_subdomain' => 'nullable|string|max:255',
            'user_id'         => 'nullable|integer',
            'owner_id'        => 'nullable|integer',
            'owner_name'      => 'nullable|string|max:255',
            'owner_email'     => 'nullable|string|max:255',
            'color'           => 'nullable|string|max:255',
            'size'            => 'nullable|string|max:255',
            'piece_per_carton'=> 'nullable|integer|min:1',
            'images'          => 'nullable|array',
        ]);

        // Verify store_id actually exists — fall back to null if not found
        $storeId = null;
        if (!empty($validated['store_id'])) {
            $storeExists = \App\Models\Store::where('id', $validated['store_id'])->exists();
            $storeId = $storeExists ? $validated['store_id'] : null;
        }

        // Verify category_id actually exists — fall back to null if not found
        $categoryId = null;
        if (!empty($validated['category_id'])) {
            $categoryExists = \App\Models\Category::where('id', $validated['category_id'])->exists();
            $categoryId = $categoryExists ? $validated['category_id'] : null;
        }

        $sku = $validated['sku'] ?? 'SKU-' . strtoupper(Str::random(6));
        $stock = (int)$validated['stock_quantity'];
        $status = $stock <= 0 ? 'Out of Stock' : ($stock <= 5 ? 'Low Stock' : 'In Stock');

        // Process images
        $processedImage = $this->processBase64Image($validated['image'] ?? null, 'primary');
        if (!$processedImage && !empty($validated['image'])) {
            $processedImage = $validated['image'];
        }

        $processedGallery = [];
        if (isset($validated['images']) && is_array($validated['images'])) {
            foreach ($validated['images'] as $img) {
                $url = is_string($img) ? $img : ($img['url'] ?? '');
                $color = is_array($img) ? ($img['color'] ?? '') : '';
                $processedUrl = $this->processBase64Image($url, 'gallery');
                
                if (is_array($img)) {
                    $processedGallery[] = ['url' => $processedUrl, 'color' => $color];
                } else {
                    $processedGallery[] = $processedUrl;
                }
            }
        }

        $product = Product::create([
            'store_id'       => $storeId,
            'category_id'    => $categoryId,
            'subcategory'    => $validated['subcategory'] ?? null,
            'name'           => $validated['name'],
            'slug'           => Str::slug($validated['name']) . '-' . Str::random(4),
            'sku'            => $sku,
            'price'          => $validated['price'],
            'compare_price'  => $validated['compare_price'] ?? null,
            'stock_quantity' => $stock,
            'description'    => $validated['description'] ?? '',
            'image'          => $processedImage,
            'status'         => $status,
            'is_active'      => $validated['is_active'] ?? true,
            'color'          => $validated['color'] ?? null,
            'size'           => $validated['size'] ?? null,
            'piece_per_carton' => !empty($validated['piece_per_carton']) ? (int)$validated['piece_per_carton'] : null,
            'images'         => $processedGallery,
        ]);

        return response()->json($product->load(['category', 'store']), 201);
    }

    public function show($idOrSlug)
    {
        $product = Product::with(['category', 'store'])
            ->where('id', $idOrSlug)
            ->orWhere('slug', $idOrSlug)
            ->orWhere('sku', $idOrSlug)
            ->firstOrFail();

        return response()->json($product);
    }

    public function update(Request $request, $id)
    {
        $product = Product::findOrFail($id);

        $this->validateBase64ImageSizes($request);

        $validated = $request->validate([
            'category_id' => 'nullable|exists:categories,id',
            'subcategory' => 'nullable|string|max:255',
            'name' => 'sometimes|required|string|max:255',
            'price' => 'sometimes|required|numeric|min:0',
            'compare_price' => 'nullable|numeric|min:0',
            'stock_quantity' => 'sometimes|required|integer|min:0',
            'sku' => 'nullable|string|max:100',
            'description' => 'nullable|string',
            'image' => 'nullable|string',
            'is_active' => 'nullable|boolean',
            'color' => 'nullable|string|max:255',
            'size' => 'nullable|string|max:255',
            'piece_per_carton' => 'nullable|integer|min:1',
            'images' => 'nullable|array',
        ]);

        if (isset($validated['name']) && $validated['name'] !== $product->name) {
            $validated['slug'] = Str::slug($validated['name']) . '-' . Str::random(4);
        }

        if (isset($validated['stock_quantity'])) {
            $stock = (int)$validated['stock_quantity'];
            $validated['status'] = $stock <= 0 ? 'Out of Stock' : ($stock <= 5 ? 'Low Stock' : 'In Stock');
        }

        if (isset($validated['image'])) {
            $validated['image'] = $this->processBase64Image($validated['image'], 'primary');
        }

        if (isset($validated['images']) && is_array($validated['images'])) {
            $processedGallery = [];
            foreach ($validated['images'] as $img) {
                $url = is_string($img) ? $img : ($img['url'] ?? '');
                $color = is_array($img) ? ($img['color'] ?? '') : '';
                $processedUrl = $this->processBase64Image($url, 'gallery');
                
                if (is_array($img)) {
                    $processedGallery[] = ['url' => $processedUrl, 'color' => $color];
                } else {
                    $processedGallery[] = $processedUrl;
                }
            }
            $validated['images'] = $processedGallery;
        }

        $product->update($validated);

        if (array_key_exists('price', $validated)) {
            $meeshoProduct = MeeshoProduct::where('product_id', $product->id)->first();
            if ($meeshoProduct) {
                $sellingPrice = (float) $product->price;
                $margin = round($sellingPrice - (float) $meeshoProduct->source_price - (float) $meeshoProduct->estimated_shipping, 2);
                $meeshoProduct->update([
                    'selling_price' => $sellingPrice,
                    'margin_amount' => $margin,
                    'margin_percentage' => $sellingPrice > 0 ? round(($margin / $sellingPrice) * 100, 2) : 0,
                ]);
            }
        }

        return response()->json($product->load(['category', 'store']));
    }

    public function destroy($id)
    {
        $product = Product::findOrFail($id);
        $product->delete();

        return response()->json(['message' => 'Product deleted successfully']);
    }
}
