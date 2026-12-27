<?php

namespace Neura\Kit\Tests\Support;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class Task extends Model
{
    use SoftDeletes;

    protected $guarded = [];

    public function siblings()
    {
        return $this->hasMany(self::class, 'owner_id', 'owner_id');
    }
}
